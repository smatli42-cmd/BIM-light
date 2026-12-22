// Vodorovná vrstva těles kusu (osazení): plocha, kterou díly zaberou mezi dvěma výškami, a řez v jedné výšce.
// Kvádr, válec, konvexní hranoly i síť trojúhelníků – otvor v desce proto sedí i na oblý tvar.
import { rect, unionRings, type PlanePolygon } from '../../covering/polygon.ts';
import type { Vec3 } from '../../covering/frame.ts';
import type { Vec2 } from '../../geometry/index.ts';
import { cutMesh, meshSilhouette, type MeshView } from '../../mesh/index.ts';
import { convexHull } from '../../outline2d/union.ts';
import type { ItemBox } from '../types.ts';

/** Pohled shora na síť: hloubka roste dolů. */
const TOP: MeshView = { flat: (p) => ({ x: p.x, y: p.y }), depth: (p) => -p.z };
const ROUND_SIDES = 32;

type Piece = { readonly a: readonly Vec3[]; readonly b: readonly Vec3[] };
export interface ZRange {
  readonly lo: number;
  readonly hi: number;
}

const flat = (p: Vec3): Vec2 => ({ x: p.x, y: p.y });

/** Hrany konvexního hranolu (obě podstavy a svislice mezi nimi). */
function pieceEdges(pc: Piece): [Vec3, Vec3][] {
  const loop = (r: readonly Vec3[]) => r.map((p, i): [Vec3, Vec3] => [p, r[(i + 1) % r.length] as Vec3]);
  return [...loop(pc.a), ...loop(pc.b), ...pc.a.map((p, i): [Vec3, Vec3] => [p, pc.b[i] as Vec3])];
}

const crossing = ([p, q]: [Vec3, Vec3], z: number): Vec2[] => {
  if (p.z === q.z || (p.z - z) * (q.z - z) > 0) return [];
  const t = (z - p.z) / (q.z - p.z);
  return [{ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t }];
};

function pieceLayer(pc: Piece, r: ZRange): Vec2[] {
  const inside = [...pc.a, ...pc.b].filter((p) => p.z >= r.lo && p.z <= r.hi).map(flat);
  const ends = [r.lo, r.hi].filter(Number.isFinite);
  const cut = pieceEdges(pc).flatMap((e) => ends.flatMap((z) => crossing(e, z)));
  const pts = [...inside, ...cut];
  return pts.length < 3 ? [] : convexHull(pts);
}

/** Půdorys kvádru nebo válce. */
export function boxRing(b: ItemBox): Vec2[] {
  if (!b.round) return rect(b.x, b.y, b.x + b.dx, b.y + b.dy);
  return Array.from({ length: ROUND_SIDES }, (_, i) => {
    const t = (2 * Math.PI * i) / ROUND_SIDES;
    return { x: b.x + (b.dx / 2) * (1 + Math.cos(t)), y: b.y + (b.dy / 2) * (1 + Math.sin(t)) };
  });
}

/** Výškový rozsah dílu. */
export const boxRange = (b: ItemBox): ZRange => ({ lo: b.z, hi: b.z + b.dz });

/** Plocha dílu ve vrstvě `r` shora (i s otvory); mimo vrstvu = []. */
export function boxLayer(b: ItemBox, r: ZRange): PlanePolygon[] {
  if (b.z >= r.hi || b.z + b.dz <= r.lo) return [];
  if (b.mesh) return meshSilhouette(b.mesh, TOP, { near: -r.hi, far: -r.lo });
  if (b.pieces) return unionRings(b.pieces.map((pc) => pieceLayer(pc, r)));
  return [{ outer: boxRing(b), holes: [] }];
}

/** Řez dílem ve výšce `z` (stěna mísy s otvorem uvnitř). */
export function boxSection(b: ItemBox, z: number): PlanePolygon[] {
  if (b.z >= z || b.z + b.dz <= z) return [];
  if (b.mesh) return cutMesh(b.mesh, TOP, -z);
  if (b.pieces) return unionRings(b.pieces.map((pc) => pieceLayer(pc, { lo: z, hi: z })));
  return [{ outer: boxRing(b), holes: [] }];
}

/** Vrchol a spodek těles kusu. */
export function bodyRange(boxes: readonly ItemBox[]): ZRange {
  const solid = boxes.filter((b) => b.dz > 0);
  if (!solid.length) return { lo: 0, hi: 0 };
  return { lo: Math.min(...solid.map((b) => b.z)), hi: Math.max(...solid.map((b) => b.z + b.dz)) };
}
