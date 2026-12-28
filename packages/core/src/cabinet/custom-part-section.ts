// Vlastní díly nábytku v řezu, pohledu a půdorysu (STAV-tvary-3d D 6): těleso šablony (víc hranolů nebo síť) se
// kreslí jedním obrysem bez švů, v řezu jednou plochou. Půdorys = čáry šablony (plan.ts) perem
// dílců nábytku, díl celý pod deskou nebo policí perem zakrytých dílců.
import { unionAll } from '../covering/polygon.ts';
import type { Primitive } from '../drawing/primitives.ts';
import { dot, type Vec2 } from '../geometry/index.ts';
import { pointInRing } from '../profile/contour.ts';
import { itemToPlan } from '../item/frame.ts';
import { placedMesh } from '../item/mesh-place.ts';
import type { Model } from '../model/types.ts';
import { convexCut, convexProjection } from '../section/convex-solids.ts';
import type { CutPiece } from '../section/cut.ts';
import { toFrame, type SectionFrame } from '../section/frame.ts';
import { cropLines, meshCutAt, meshProjection, type MarkedProjection } from '../section/mesh-section.ts';
import type { Projected } from '../section/projection.ts';
import type { PointDepth } from '../section/surface-depth.ts';
import type { SectionRange } from '../section/types.ts';
import type { ElementGraphics } from '../style/graphics.ts';
import type { ViewMark } from '../window/view-marks.ts';
import type { PlacedPart } from './custom-part.ts';
import { cabinetCustomParts } from './custom-parts.ts';
import { boardBox } from './frame.ts';
import { decalOutlines } from './graphic-decals.ts';
import type { CabinetSolid } from './solids.ts';
import type { Cabinet } from './types.ts';
import { upholsteryPlan } from './upholstery-section.ts';

/** Klíč tělesa šablony bez pořadí kusu (`base:1:0#2` → `base:1:0`). */
export const partBodyKey = (key: string): string => key.split('#')[0] as string;

const meshOf = (x: CabinetSolid) => (x.mesh ? [placedMesh(x.mesh.local, x.mesh.place)] : []);

/** Řez dílců: kusy jednoho materiálu; sítě se řežou přesně. */
export function solidsCut(
  id: string,
  xs: readonly CabinetSolid[],
  f: SectionFrame,
  range: SectionRange | null,
): CutPiece[] {
  const meshes = xs.flatMap(meshOf);
  const convex = xs.filter((x) => !x.mesh);
  return convexCut(
    id,
    xs[0]?.materialId ?? '',
    convex,
    f,
    range,
    meshes.length ? (p) => meshCutAt(meshes, f, p) : undefined,
  );
}

/** Pohledové plochy skupiny: kusy sjednocené do jedné plochy s dírou, síť se svými hranami. */
export function solidsProjection(
  id: string,
  xs: readonly CabinetSolid[],
  f: SectionFrame,
  range: SectionRange | null,
): MarkedProjection[] {
  const meshes = xs.flatMap(meshOf).flatMap((m) => meshProjection(id, m, f, range));
  if (meshes.length) return meshes;
  // Zalomený řez: tvarovaný díl se sjednotí v každém úseku zvlášť.
  if (f.parts.length > 1 && xs.some((x) => x.bulk !== undefined))
    return f.parts.flatMap((part) => solidsProjection(id, xs, { ...f, parts: [part] }, range));
  const ps = convexProjection(id, xs, f, range);
  const [first, ...rest] = ps;
  if (!first || f.parts.length > 1) return ps;
  const marks = creaseMarks(xs, f, range);
  if (!rest.length) return marks.length ? [{ ...first, marks }] : ps;
  const all = rest.reduce((a, p) => unionAll(a, p.shapes), first.shapes);
  const shapes = xs[0]?.outerOnly ? all.map((p) => ({ ...p, holes: [] })) : all;
  const depth = Math.min(...ps.map((p) => p.depth));
  // Hloubka v bodě = nejbližší kus skupiny, který v něm opravdu je (lamely před podkladem; fronta-nalezu-2 PK-11).
  return [{ ...first, depth, shapes, at: nearestAt(ps, depth), ...(marks.length && { marks }) }];
}

const within = (p: Projected, q: Vec2): boolean =>
  p.shapes.some((s) => pointInRing(q, s.outer) && !s.holes.some((h) => pointInRing(q, h)));

/** Hloubka sjednocené plochy v bodě výkresu; mimo všechny kusy (bod na obrysu) nejbližší bod skupiny. */
function nearestAt(ps: readonly Projected[], fallback: number): PointDepth {
  return (q) => {
    const hit = ps.filter((p) => within(p, q));
    return hit.length ? Math.min(...hit.map((p) => (p.at ? p.at(q) : p.depth))) : fallback;
  };
}

type Edges = NonNullable<CabinetSolid['creases']>;

/** Hrany tvaru obrácené k pozorovateli (profil vlysu) a obrysy grafiky na desce jako čáry pohledu; jen za rovinou řezu a v jeho výšce. */
function creaseMarks(xs: readonly CabinetSolid[], f: SectionFrame, range: SectionRange | null): ViewMark[] {
  const part = f.parts[0];
  if (!part) return [];
  const toward = (es: Edges = []) => es.filter((e) => dot(f.look, e.out) < -0.5);
  const creases = xs.flatMap((x) => toward(x.creases));
  const decals = xs.flatMap((x) =>
    (x.decals ?? []).flatMap((d) =>
      dot(f.look, d.out) < -0.5 ? decalOutlines(d).map((points) => ({ points, out: d.out })) : [],
    ),
  );
  const lines = (es: Edges) =>
    es.flatMap((e) => {
      const ps = e.points.map((p) => ({ ...toFrame(f, p), z: p.z }));
      const seen = ps.every((p) => p.d >= part.d0 - 0.5 && p.d - part.d0 <= f.depth);
      return seen ? [ps.map((p) => ({ x: p.u, y: p.z }))] : [];
    });
  const marks = (es: Edges, own?: Pick<ViewMark, 'edge'>) =>
    cropLines(lines(es), part, range).map((points) => ({
      ...{ role: 'hrana tvaru' as const, points, closed: false, dashed: false },
      ...own,
    }));
  return [...marks(creases), ...marks(decals, { edge: 'cabinet.viewGraphics' })];
}

/** Plochy jednoho pole čalounění v hrubé podrobnosti: jeden obrys bez švů a hran dílů. */
export function joinedProjection(ps: readonly MarkedProjection[], f: SectionFrame): Projected[] {
  const plain = ps.map(({ marks: _seams, ...p }): Projected => p);
  const [first, ...rest] = plain;
  if (!first || !rest.length || f.parts.length > 1) return plain;
  const shapes = rest.reduce((a, p) => unionAll(a, p.shapes), first.shapes);
  return [{ ...first, depth: Math.min(...plain.map((p) => p.depth)), shapes }];
}

/** Leží díl celý pod některým dílcem (deska stolu, police, strop skříně)? */
const underBoard = (c: Cabinet, { box: k }: PlacedPart): boolean =>
  c.boards.map(boardBox).some((b) => {
    const e = 0.5;
    const inside = b.x <= k.x + e && b.x + b.dx >= k.x + k.dx - e;
    return inside && b.y <= k.y + e && b.y + b.dy >= k.y + k.dy - e && b.z >= k.z + k.dz - e;
  });

export function drawCustomPartsPlan(m: Model, c: Cabinet, gx: ElementGraphics): Primitive[] {
  // Střední podrobnost kreslí kus obrysem: díl pod deskou v něm není (jako nohy z profilu), vyčnívající ano.
  const seen = (gx.item('cabinet.boards') ?? gx.item('cabinet.outline'))?.stroke;
  const hidden = gx.item('cabinet.hidden')?.stroke;
  if (!seen && !hidden) return [];
  return cabinetCustomParts(m, c).flatMap((p) => {
    const covered = underBoard(c, p);
    if (p.mount === 'upholstery') {
      const line = covered ? hidden : seen;
      const seams = covered ? undefined : gx.item('cabinet.upholsterySeams')?.stroke;
      return line ? upholsteryPlan(c.id, p, { line, ...(seams && { seams }) }) : [];
    }
    // Zakrytý díl jen viditelnými hranami, ať se pod deskou čáry nevrší.
    return p.shape.plan.medium.flatMap((l): Primitive[] => {
      // Půdorys vlastní šablony jsou jen lomené čáry (item-template/plan.ts).
      if (l.kind === 'fill' || l.kind === 'arc') return [];
      const stroke = covered || l.role === 'hidden' ? hidden : seen;
      if (!stroke) return [];
      return [
        {
          kind: 'line',
          points: l.points.map((q) => itemToPlan(p.frame, q.x, q.y)),
          closed: l.closed,
          stroke,
          source: { elementId: c.id, role: `vlastní díl ${p.id}` },
        },
      ];
    });
  });
}
