// Skříň v řezu a pohledu (návrh nábytku N2 – pohled na čelo a svislý řez, vzor kap. 3a): každý dílec je
// konvexní těleso (solids.ts, i se šikminou a zaklopením); rovinou řezu proříznutý dílec = řezaný kus se
// šrafou materiálu (každý dílec zvlášť, spáry mezi deskami zůstanou vidět), za rovinou pohledové plochy.
// Značky: úhlopříčky otevírání na čele dvířek (vrchol na straně závěsů, ČSN 01 3420 jako u oken) a dílce
// schované za dvířky čárkovaně. Pera a typy čar z položek kresby (funkce grafiky).
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { convexCut, convexProjection } from '../section/convex-solids.ts';
import type { CutPiece } from '../section/cut.ts';
import { toFrame, type SectionFrame } from '../section/frame.ts';
import type { Projected } from '../section/projection.ts';
import type { Section } from '../section/types.ts';
import { resolveGraphics, type ElementGraphics } from '../style/graphics.ts';
import { categoryState } from '../view/effective.ts';
import { viewShows } from '../view/hidden.ts';
import { allCabinets, cabinetFacts } from './draw-view.ts';
import { boardBox, cabinetFrame, toPlan } from './frame.ts';
import { cabinetSolids, type CabinetSolid } from './solids.ts';
import type { Cabinet } from './types.ts';

/** Skříně, které řez / pohled ukáže, s grafikou. */
export function sectionCabinets(model: Model, s: Section): { c: Cabinet; g: ElementGraphics }[] {
  if (!categoryState(model.display, s, 'furniture').visible) return [];
  return allCabinets(model).flatMap((c) => {
    if (c.variant.kind !== 'main' || !viewShows(model, s, c.id)) return [];
    const g = resolveGraphics(model.display, s, cabinetFacts(c));
    return g.effect.visible ? [{ c, g }] : [];
  });
}

/** Řezané kusy dílců (jen řez; každý dílec zvlášť). */
export function cabinetSectionCut(model: Model, c: Cabinet, f: SectionFrame, s: Section): CutPiece[] {
  return cabinetSolids(model, c).flatMap((x) => convexCut(c.id, x.materialId ?? '', [x], f, s.range));
}

export function cabinetSectionProjection(model: Model, c: Cabinet, f: SectionFrame, s: Section): Projected[] {
  return convexProjection(c.id, cabinetSolids(model, c), f, s.range);
}

/** Obdélník tělesa na výkrese (u, z) a jeho hloubka za rovinou (nejbližší a nejvzdálenější bod). */
function onSheet(f: SectionFrame, x: CabinetSolid) {
  const pts = x.faces.flat();
  const us = pts.map((p) => toFrame(f, p).u);
  const ds = pts.map((p) => toFrame(f, p).d);
  const zs = pts.map((p) => p.z);
  return {
    u0: Math.min(...us),
    u1: Math.max(...us),
    z0: Math.min(...zs),
    z1: Math.max(...zs),
    near: Math.min(...ds),
    far: Math.max(...ds),
  };
}
type Sheet = ReturnType<typeof onSheet>;

const inFront = (f: SectionFrame, b: Sheet) => b.near >= -0.5 && b.near <= f.depth;
const inside = (a: Sheet, b: Sheet, eps = 1) =>
  a.u0 >= b.u0 - eps && a.u1 <= b.u1 + eps && a.z0 >= b.z0 - eps && a.z1 <= b.z1 + eps;

const line = (points: Vec2[], stroke: Stroke, id: string, role: string, closed = false): Primitive => ({
  kind: 'line',
  points,
  closed,
  stroke,
  source: { elementId: id, role },
});

/** Úhlopříčky otevírání na čele dvířek, které je k pozorovateli (vrchol uprostřed strany závěsů). */
function doorMarks(model: Model, c: Cabinet, f: SectionFrame, stroke: Stroke): Primitive[] {
  const cf = cabinetFrame(model, c);
  return c.boards.flatMap((b) => {
    if (b.role !== 'door') return [];
    const k = boardBox(b);
    const front = toFrame(f, toPlan(cf, k.x + k.dx / 2, k.y)).d;
    const back = toFrame(f, toPlan(cf, k.x + k.dx / 2, k.y + k.dy)).d;
    // Čelo musí mířit k pozorovateli (dvířka z boku nebo zezadu značku nemají).
    if (back - front < k.dy / 2 || front < -0.5 || front > f.depth) return [];
    const left = (b.hinge ?? 'left') === 'left';
    const uh = toFrame(f, toPlan(cf, left ? k.x : k.x + k.dx, k.y)).u;
    const uf = toFrame(f, toPlan(cf, left ? k.x + k.dx : k.x, k.y)).u;
    const [z0, z1] = [cf.z0 + k.z, cf.z0 + k.z + k.dz];
    const pts = [
      { x: uf, y: z0 },
      { x: uh, y: (z0 + z1) / 2 },
      { x: uf, y: z1 },
    ];
    return [line(pts, stroke, c.id, `otevírání ${b.id}`)];
  });
}

/** Dílce celé za dvířky (police, příčky) čárkovaně – v pohledu na zavřenou skříň nejsou vidět. */
function hiddenBoards(model: Model, c: Cabinet, f: SectionFrame, stroke: Stroke): Primitive[] {
  const solids = cabinetSolids(model, c).map((x) => ({ x, r: onSheet(f, x) }));
  const doors = solids.filter(
    (d) => c.boards.find((b) => b.id === d.x.boardId)?.role === 'door' && inFront(f, d.r),
  );
  const [first, ...rest] = doors;
  if (!first) return [];
  // Dvířka vedle sebe (spára pár mm) zakrývají společně – obálka všech dvířek před skříní.
  const wall = rest.reduce(
    (a, d) => ({
      u0: Math.min(a.u0, d.r.u0),
      u1: Math.max(a.u1, d.r.u1),
      z0: Math.min(a.z0, d.r.z0),
      z1: Math.max(a.z1, d.r.z1),
      near: Math.min(a.near, d.r.near),
      far: Math.max(a.far, d.r.far),
    }),
    first.r,
  );
  return solids.flatMap(({ x, r }) => {
    if (!inFront(f, r) || doors.some((d) => d.x === x)) return [];
    if (wall.far > r.near + 0.5 || !inside(r, wall, 5)) return [];
    const ring = [
      { x: r.u0, y: r.z0 },
      { x: r.u1, y: r.z0 },
      { x: r.u1, y: r.z1 },
      { x: r.u0, y: r.z1 },
    ];
    return [line(ring, stroke, c.id, `skrytý dílec ${x.boardId}`, true)];
  });
}

/** Značky skříní v řezu a pohledu: otevírání dvířek a dílce za dvířky. */
export function drawCabinetSectionMarks(model: Model, s: Section, f: SectionFrame): Primitive[] {
  return sectionCabinets(model, s).flatMap(({ c, g }) => {
    const open = g.item('cabinet.viewOpening')?.stroke;
    const hidden = g.item('cabinet.viewHidden')?.stroke;
    return [
      ...(open ? doorMarks(model, c, f, open) : []),
      ...(hidden ? hiddenBoards(model, c, f, hidden) : []),
    ];
  });
}
