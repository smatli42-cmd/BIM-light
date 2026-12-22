// Pohledy na šablonu v editoru (PS6, maketa: Půdorys, Zepředu, Z boku, 3D): obrys každého tělesa v rovině pohledu
// a pořadí kreslení od nejvzdálenějšího. Půdorys má čelo dole (y dopředu), pohled z boku je zleva (čelo vpravo).
// Bez barev a čar – vzhled dá editor. Těleso ze sítě (Rotace, Trubka) se promítne siluetou.
import { unionRings, type PlanePolygon } from '../../covering/polygon.ts';
import type { Vec3 } from '../../covering/frame.ts';
import type { Vec2 } from '../../geometry/index.ts';
import { meshSilhouette, type MeshView } from '../../mesh/index.ts';
import { convexHull } from '../../outline2d/union.ts';
import { prism } from '../../stair/prism.ts';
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
}

/** Vrcholy tělesa: podstavy kvádru nebo zaobleného obdélníku. */
function boxPiece(s: PartSolid): { a: Vec3[]; b: Vec3[] } {
  const ring = partUnits({ ...s, z: 0, dz: 0 })[0]?.poly.outer ?? [];
  return { a: ring.map((p) => ({ ...p, z: s.z })), b: ring.map((p) => ({ ...p, z: s.z + s.dz })) };
}

function polygonsOf(s: PartSolid, view: TemplateView): PlanePolygon[] {
  const { flat } = VIEW[view];
  if (s.mesh) return meshSilhouette(s.mesh, VIEW[view]);
  if (s.pieces?.length) return unionRings(s.pieces.map((pc) => convexHull([...pc.a, ...pc.b].map(flat))));
  if (view === 'plan') return partUnits(s).map((u) => u.poly);
  const { a, b } = boxPiece(s);
  return [{ outer: convexHull([...a, ...b].map(flat)), holes: [] }];
}

/** Kde díl začíná směrem k pozorovateli (větší = blíž). */
const nearness: Readonly<Record<TemplateView, (s: PartSolid) => number>> = {
  plan: (s) => s.z + s.dz,
  front: (s) => s.y + s.dy,
  side: (s) => -s.x,
};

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
  const list = solids.map((s, i) => ({
    near: near(s),
    shape: {
      part: s.part,
      solid: i,
      polygons: polygonsOf(s, view),
      hidden: view === 'plan' && solids.some((o) => covers(o, s)),
      cut: s.cut,
    },
  }));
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
