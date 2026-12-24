// Pohledy na šablonu v editoru (PS6, maketa: Půdorys, Zepředu, Z boku, 3D): obrys každého tělesa v rovině pohledu
// a pořadí kreslení od nejvzdálenějšího. Půdorys má čelo dole (y dopředu), pohled z boku je zleva (čelo vpravo).
// Bez barev a čar – vzhled dá editor. Těleso ze sítě (Rotace, Trubka) se promítne siluetou.
import { unionRings, type PlanePolygon } from '../../covering/polygon.ts';
import type { Vec3 } from '../../covering/frame.ts';
import type { Vec2 } from '../../geometry/index.ts';
import { meshSilhouette, rayDepth, visibleEdges, type MeshView, type TriMesh } from '../../mesh/index.ts';
import { convexHull } from '../../outline2d/union.ts';
import { prism } from '../../stair/prism.ts';
import { boxPiece } from '../part-mesh.ts';
import type { PartSolid } from '../parts.ts';
import { partUnits } from '../plan-units.ts';
import type { Axis } from './size-expr.ts';

export const TEMPLATE_VIEWS = ['plan', 'front', 'side'] as const;
export type TemplateView = (typeof TEMPLATE_VIEWS)[number];

/** Osy kusu v rovině pohledu: vodorovná a svislá. */
export const VIEW_AXES: Readonly<Record<TemplateView, readonly [Axis, Axis]>> = {
  plan: ['x', 'y'],
  front: ['x', 'z'],
  side: ['y', 'z'],
};

const VIEW: Readonly<Record<TemplateView, MeshView>> = {
  plan: { flat: (p) => ({ x: p.x, y: p.y }), depth: (p) => -p.z },
  front: { flat: (p) => ({ x: p.x, y: p.z }), depth: (p) => -p.y },
  side: { flat: (p) => ({ x: p.y, y: p.z }), depth: (p) => p.x },
};

export interface TemplateShape {
  readonly part: string;
  /** Pořadí tělesa ve výpočtu (kopie dílu). */
  readonly solid: number;
  readonly polygons: readonly PlanePolygon[];
  /** V půdorysu zakryté vyšším dílem (kreslí se čárkovaně). */
  readonly hidden: boolean;
  readonly cut: boolean;
  /** Švy, knoflíky a lem měkkého povrchu, které jsou v pohledu vidět. */
  readonly lines?: readonly (readonly Vec2[])[];
}

function polygonsOf(s: PartSolid, view: TemplateView): PlanePolygon[] {
  const { flat } = VIEW[view];
  if (s.mesh) return meshSilhouette(s.mesh, VIEW[view]);
  if (s.pieces?.length) return unionRings(s.pieces.map((pc) => convexHull([...pc.a, ...pc.b].map(flat))));
  if (view === 'plan') return partUnits(s).map((u) => u.poly);
  const { a, b } = boxPiece(s);
  return [{ outer: convexHull([...a, ...b].map(flat)), holes: [] }];
}

const SEAMS = new WeakMap<TriMesh, Partial<Record<TemplateView, Vec2[][]>>>();

/** Viditelné hrany měkkého povrchu; síť je neměnná, každý pohled se počítá jednou. */
function seamsOf(m: TriMesh, view: TemplateView, outline: readonly PlanePolygon[]): Vec2[][] {
  const own = SEAMS.get(m) ?? {};
  const all = { near: -Infinity, far: Infinity };
  const lines = own[view] ?? visibleEdges(m, VIEW[view], rayDepth(m, VIEW[view]), all, outline);
  SEAMS.set(m, { ...own, [view]: lines });
  return lines;
}

/** Kde díl začíná směrem k pozorovateli (větší = blíž). */
const nearness: Readonly<Record<TemplateView, (s: PartSolid) => number>> = {
  plan: (s) => s.z + s.dz,
  front: (s) => s.y + s.dy,
  side: (s) => -s.x,
};

/** Osa, podél které se pohled dívá. */
const SIGHT: Readonly<Record<TemplateView, Axis>> = { plan: 'z', front: 'y', side: 'x' };

const EPS = 0.5;
const covers = (o: PartSolid, s: PartSolid) =>
  !o.cut &&
  o.z + o.dz > s.z + s.dz + EPS &&
  o.x <= s.x + EPS &&
  o.y <= s.y + EPS &&
  o.x + o.dx >= s.x + s.dx - EPS &&
  o.y + o.dy >= s.y + s.dy - EPS;

/** Obrysy těles v pohledu od zadních k předním; zakryté díly půdorysu a výřezy nakonec (kreslí se čarou). */
export function templateShapes(solids: readonly PartSolid[], view: TemplateView): TemplateShape[] {
  const near = nearness[view];
  const soft = new Set(solids.filter((s) => s.cushion).map((s) => s.part));
  const facing = new Set(solids.filter((s) => s.cushion?.axis === SIGHT[view]).map((s) => s.part));
  // Při pohledu na líc je knoflík v prošití vidět, i když leží za nejvyšším místem potahu; z boku ho potah zakryje.
  const front = (s: PartSolid) =>
    facing.has(s.part) ? Math.max(...solids.filter((o) => o.part === s.part).map(near)) : near(s);
  const list = solids.flatMap((s, i) => {
    // Pěna a podklad celé pod potahem v pohledu nejsou.
    if (s.inside) return [];
    const polygons = polygonsOf(s, view);
    const hidden = view === 'plan' && solids.some((o) => o.part !== s.part && covers(o, s));
    const lines =
      s.mesh && (soft.has(s.part) || s.mesh.seams) && !hidden ? seamsOf(s.mesh, view, polygons) : null;
    const shape = { part: s.part, solid: i, polygons, hidden, cut: s.cut, ...(lines && { lines }) };
    return [{ near: front(s), shape }];
  });
  const last = (x: TemplateShape) => (x.cut ? 2 : x.hidden ? 1 : 0);
  return list.sort((a, b) => last(a.shape) - last(b.shape) || a.near - b.near).map((x) => x.shape);
}

/** Stěny tělesa dílu v mm kusu (pro 3D editoru); díl ze sítě má trojúhelníky. */
export function partFaces(s: PartSolid): Vec3[][] {
  if (s.mesh) {
    const { points, triangles } = s.mesh;
    const at = (i: number) => points[triangles[i] ?? 0] ?? { x: 0, y: 0, z: 0 };
    return Array.from({ length: triangles.length / 3 }, (_, k) => [at(3 * k), at(3 * k + 1), at(3 * k + 2)]);
  }
  const pcs = s.pieces?.length ? s.pieces : [boxPiece(s)];
  return pcs.flatMap((pc) => prism([...pc.a], [...pc.b]));
}

export const boundsOf = (pts: readonly Vec2[]) => ({
  x0: Math.min(...pts.map((p) => p.x)),
  x1: Math.max(...pts.map((p) => p.x)),
  y0: Math.min(...pts.map((p) => p.y)),
  y1: Math.max(...pts.map((p) => p.y)),
});
