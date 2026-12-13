// Spárořez obkladu v řezu a pohledu (H1c, připomínka uživatele 13. 12.: „v pohledu uvnitř domu není
// spárořez vidět“): spáry obkládaných líců stěn natočených k divákovi se z roviny plochy (u, v) přenesou do
// výkresu a ořežou viditelnou částí stěny (bez řezaných a bližších prvků – jako povrchové šrafy). Pero, barva
// a viditelnost přes funkci grafiky (fakta úpravy, barva spáry typu jako vlastní výchozí grafika, položka
// hatch.finish a vrstva Šrafy › Úpravy povrchů). Kreslí se jako v půdorysu, jen když styl spárořez ukazuje.
import { clipSegment } from '../covering/clip-line.ts';
import { coveringFacts } from '../covering/color.ts';
import { showsTileJoints } from '../covering/draw-joints.ts';
import type { SurfaceFrame, Vec3 } from '../covering/frame.ts';
import type { PlanePolygon } from '../covering/polygon.ts';
import { roomTiling, type SurfaceTiling } from '../covering/tiles.ts';
import type { Primitive } from '../drawing/primitives.ts';
import { each, type SkipLog } from '../draw-guard/skip-log.ts';
import { dot, type Vec2 } from '../geometry/index.ts';
import { FINISH_ITEM_KEY } from '../hatch/draw-items.ts';
import type { Model } from '../model/types.ts';
import type { Room } from '../room/types.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { finishJoint } from '../style/hatch-graphics.ts';
import { categoryState } from '../view/effective.ts';
import type { ProjItem } from './draw-fills.ts';
import { toFrame, type SectionFrame } from './frame.ts';
import type { CutItem } from './items.ts';
import { ringsOf } from './pieces.ts';
import { visibleShapes } from './surface-patterns.ts';
import { toView, type ViewFace } from './surface-faces.ts';
import type { Section } from './types.ts';

/** Pod tímto zkrácením je líc skoro z boku – spáry se nekreslí (jako povrchové šrafy). */
const EDGE_ON = 0.05;
const xy = (p: Vec3): Vec2 => ({ x: p.x, y: p.y });

/** Rovinný líc natočený k divákovi → převod (u, v) do výkresu; oblouková stěna a líc z boku = null. */
function viewFace(frame: SurfaceFrame, f: SectionFrame): ViewFace | null {
  if (frame.kind !== 'plane' || dot(xy(frame.normal), f.look) > -EDGE_ON) return null;
  return {
    o: { x: toFrame(f, xy(frame.origin)).u, y: frame.origin.z },
    a: { x: dot(xy(frame.u), f.right), y: frame.u.z },
    b: { x: dot(xy(frame.v), f.right), y: frame.v.z },
  };
}

function tilingJoints(
  model: Model,
  s: Section,
  f: SectionFrame,
  room: Room,
  t: SurfaceTiling,
  seen: PlanePolygon[],
) {
  const face = viewFace(t.surface.frame, f);
  if (!face || seen.length === 0) return [];
  const g = resolveGraphics(model.display, s, {
    ...coveringFacts(room, t.type),
    ownDefault: { lineColor: t.tile.jointColor },
  });
  const e = g.effect.visible ? finishJoint(g.effect, g.itemState(FINISH_ITEM_KEY)) : null;
  if (!e) return [];
  const stroke = { pen: e.layerPen, color: e.lineColor, lineType: e.lineType };
  return t.layout.joints.flatMap((j) =>
    clipSegment(seen, toView(face, j.a), toView(face, j.b)).map((c): Primitive => ({
      kind: 'line',
      points: [c.a, c.b],
      closed: false,
      stroke,
      source: { elementId: room.id, role: 'spárořez' },
    })),
  );
}

/** Spárořez obkládaných líců stěn viditelných v řezu / pohledu. */
export function drawSectionCoveringJoints(
  model: Model,
  s: Section,
  f: SectionFrame,
  items: readonly ProjItem[],
  cut: readonly CutItem[],
  log?: SkipLog,
): Primitive[] {
  if (!showsTileJoints(model, s) || !categoryState(model.display, s, 'covering').visible) return [];
  const walls = new Map<string, ProjItem[]>();
  for (const p of items)
    if (model.elements[p.elementId]?.category === 'wall')
      walls.set(p.elementId, [...(walls.get(p.elementId) ?? []), p]);
  if (walls.size === 0) return [];
  const cutRings = cut.flatMap((c) => c.pieces.flatMap((p) => ringsOf(p.shapes)));
  const seen = new Map<string, PlanePolygon[]>();
  const seenOf = (wallId: string) =>
    seen.get(wallId) ??
    seen
      .set(
        wallId,
        (walls.get(wallId) ?? []).flatMap((p) => visibleShapes(p, items, cutRings)),
      )
      .get(wallId) ??
    [];
  // Obklady se počítají jen pro místnosti podlaží zobrazených stěn (roomTiling je drahý, mezipaměť na model).
  const storeys = new Set([...walls.keys()].map((id) => model.elements[id]?.storeyId));
  return Object.values(model.rooms)
    .filter((r) => r.variant.kind === 'main' && storeys.has(r.storeyId))
    .flatMap(
      each(log, 'room', (room) =>
        roomTiling(model, room)
          .filter((t) => t.surface.place === 'wall' && t.surface.wallId && walls.has(t.surface.wallId))
          .flatMap((t) => tilingJoints(model, s, f, room, t, seenOf(t.surface.wallId ?? ''))),
      ),
    );
}
