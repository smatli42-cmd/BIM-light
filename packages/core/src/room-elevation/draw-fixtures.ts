// Kresba zařizovacích předmětů v pohledu na stěnu (docs/navrh-zarizovaci-predmety.md, Z3): skutečná tělesa promítnutá
// stejně jako v řezu, se zakrytím mezi sebou i obkladu za nimi; sklo nic nezakrývá. Přes ně vývody: teplá a studená
// tečkou, odpad kroužkem s křížkem.
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Outlet } from '../fixture/outlets.ts';
import { rightOf, wallPoint, type WallSpan } from '../fixture/wall-marks.ts';
import { placedMesh, trimmedSolids } from '../item/mesh-place.ts';
import { itemSolids } from '../item/solids.ts';
import type { Item } from '../item/types.ts';
import { convexProjection } from '../section/convex-solids.ts';
import type { ProjItem } from '../section/draw-fills.ts';
import { drawProjection, drawProjectionFills } from '../section/draw.ts';
import type { SectionFrame } from '../section/frame.ts';
import { meshProjection } from '../section/mesh-section.ts';
import { occluder, visibleParts } from '../section/occlude.ts';
import { coverRings } from '../section/pieces.ts';
import type { ElementGraphics } from '../style/graphics.ts';
import type { PanelCtx } from './draw-panel.ts';
import type { PanelFixtures } from './fixtures.ts';
import { strokeOf } from './look.ts';
import { toDrawing, type RoomElevationPanel } from './panels.ts';
import { movePrimitives } from './viewports.ts';

/** Odkud se na stěnu díváme (mm od líce): dál než nejhlubší předmět. */
const EYE = 4000;
/** Poloměr vývodu vody a odpadu a přesah křížku (mm ve skutečnosti). */
const [WATER_R, DRAIN_R, CROSS] = [26, 45, 1.4];

/** Rovina pohledu před stěnou panelu; výška je nad ±0,000. */
const frameOf = (w: WallSpan): SectionFrame => ({
  origin: wallPoint(w, 0, EYE),
  right: rightOf(w),
  look: { x: -w.inward.x, y: -w.inward.y },
  length: w.length,
  depth: EYE + 1000,
  parts: [{ u0: 0, u1: w.length, d0: 0 }],
});

/** Sklo je vidět jen obrysem: bez výplně a nic nezakryje. */
const clear = (g: ElementGraphics): ElementGraphics => ({
  ...g,
  effect: { ...g.effect, surfaceColor: null },
});

function projected(c: PanelCtx, it: Item, f: SectionFrame): ProjItem[] {
  const g = c.look.fixture(it);
  return trimmedSolids(itemSolids(c.model, it), c.detail).flatMap((x) => {
    if (x.inside) return [];
    const parts = x.mesh
      ? meshProjection(it.id, placedMesh(x.mesh.local, x.mesh.place), f, null)
      : convexProjection(it.id, [x], f, null);
    const glass = x.boardId.startsWith('glass:');
    return parts.map((p): ProjItem => (glass ? { ...p, cover: [], g: clear(g) } : { ...p, g }));
  });
}

const ring = (at: Vec2, r: number): Vec2[] =>
  Array.from({ length: 24 }, (_, i) => {
    const a = (i / 24) * 2 * Math.PI;
    return { x: at.x + r * Math.cos(a), y: at.y + r * Math.sin(a) };
  });

function outletMark(c: PanelCtx, o: Outlet, at: Vec2, id: string): Primitive[] {
  const e = c.look.outlet(o.kind);
  const st: Stroke = strokeOf(e, e.layerPen);
  const source = { elementId: id, role: o.kind === 'drain' ? 'vývod odpadu' : 'vývod vody' };
  const r = o.kind === 'drain' ? DRAIN_R : WATER_R;
  const line = (points: readonly Vec2[], closed = false): Primitive => ({
    ...{ kind: 'line', points, closed, stroke: st, source },
  });
  const cross = [
    line([
      { x: at.x - CROSS * r, y: at.y },
      { x: at.x + CROSS * r, y: at.y },
    ]),
    line([
      { x: at.x, y: at.y - CROSS * r },
      { x: at.x, y: at.y + CROSS * r },
    ]),
  ];
  const dot: Primitive[] =
    o.kind !== 'drain' && e.fillColor
      ? [{ kind: 'fill', polygon: ring(at, r), color: e.fillColor, transparency: e.transparency, source }]
      : [];
  return [...dot, line(ring(at, r), true), ...cross];
}

/** Vývody předmětů panelu ve výkrese. */
function drawOutlets(c: PanelCtx, p: RoomElevationPanel, fs: PanelFixtures): Primitive[] {
  return fs.items.flatMap(({ it, outlets }) =>
    (outlets?.outlets ?? []).flatMap((o) =>
      outletMark(c, o, toDrawing(p, { x: (outlets?.u ?? 0) + o.shift, y: o.z + fs.lift }), it.id),
    ),
  );
}

/** Čáry obkladu a otvorů bez částí, které předměty zakryjí (kresba maluje výplně pod všechny čáry). */
function behind(prims: readonly Primitive[], items: readonly ProjItem[], o: Vec2): Primitive[] {
  const occ = items.map((p) => occluder(p.elementId, p.depth, coverRings(p), p.front, p.at, p.solid));
  const wall = { elementId: '', depth: Number.MAX_VALUE };
  const local = (p: Vec2): Vec2 => ({ x: p.x - o.x, y: p.y - o.y });
  const near = (p: Extract<Primitive, { kind: 'line' }>) => {
    const pts = p.points.map(local);
    const box = occluder('', 0, [pts]).box;
    return occ.some(
      (k) =>
        k.box.min.x < box.max.x + 1 &&
        k.box.max.x > box.min.x - 1 &&
        k.box.min.y < box.max.y + 1 &&
        k.box.max.y > box.min.y - 1,
    );
  };
  return prims.flatMap((p): Primitive[] => {
    if (p.kind !== 'line' || !near(p)) return [p];
    const pts = p.closed ? [...p.points, p.points[0] as Vec2] : p.points;
    return pts.slice(1).flatMap((b, i) =>
      visibleParts(local(pts[i] as Vec2), local(b), wall, occ).map((s) => ({
        ...p,
        points: s.map((q) => ({ x: q.x + o.x, y: q.y + o.y })),
        closed: false,
      })),
    );
  });
}

/** Kresba stěny `under` a předměty před ní; bez předmětů beze změny. */
export function drawPanelFixtures(
  c: PanelCtx,
  p: RoomElevationPanel,
  fs: PanelFixtures | null,
  under: readonly Primitive[],
): Primitive[] {
  if (!fs) return [...under];
  const f = frameOf(fs.span);
  const items = fs.items.flatMap(({ it }) => projected(c, it, f));
  const floor = c.model.storeys[c.room.storeyId]?.elevation ?? 0;
  const bodies = [...drawProjectionFills(items, []), ...drawProjection(items, [])];
  const at = { x: p.dx, y: p.dy + fs.lift - floor };
  return [
    ...behind(under, items, at),
    ...movePrimitives(bodies, at),
    ...(c.view.fixtures === 'outlets' ? drawOutlets(c, p, fs) : []),
  ];
}
