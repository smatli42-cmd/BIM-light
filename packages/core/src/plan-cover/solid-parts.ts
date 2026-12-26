// Díly pro zakrývání z 3D těles kusu (skříň, předmět): konvexní těleso = obal shora, síť = silueta s výškou
// povrchu. Zakrývá tedy skutečný tvar dílu včetně oblouků a otvorů, ne obdélník kusu.
import type { CabinetSolid } from '../cabinet/solids.ts';
import type { Vec3 } from '../covering/frame.ts';
import type { PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { placedMesh } from '../item/mesh-place.ts';
import {
  FULL_DEPTH,
  meshSilhouette,
  rayDepth,
  type MeshPlacement,
  type MeshView,
  type TriMesh,
} from '../mesh/index.ts';
import { convexHull } from '../outline2d/union.ts';
import { outward } from '../stair/prism.ts';
import { boxOf, type CoverPart } from './types.ts';

const TOP: MeshView = { flat: (p) => ({ x: p.x, y: p.y }), depth: (p) => -p.z };
/** Sklon, do kterého je horní stěna vodorovná. */
const FLAT = 1e-4;

/** Rovina horní stěny: z = a·x + b·y + c; null = svislá nebo vodorovná stěna. */
function slopeOfFace(f: readonly Vec3[]): { a: number; b: number; c: number } | null {
  let [nx, ny, nz] = [0, 0, 0];
  f.forEach((p, i) => {
    const q = f[(i + 1) % f.length] as Vec3;
    nx += (p.y - q.y) * (p.z + q.z);
    ny += (p.z - q.z) * (p.x + q.x);
    nz += (p.x - q.x) * (p.y + q.y);
  });
  const len = Math.hypot(nx, ny, nz);
  const o = f[0];
  if (!o || nz <= 1e-6 * len) return null;
  const [a, b] = [-nx / nz, -ny / nz];
  return { a, b, c: o.z - a * o.x - b * o.y };
}

/** Část konvexního obrysu, nad kterou je rovina stěny výš než `z`. */
function clipAbove(ring: readonly Vec2[], s: { a: number; b: number; c: number }, z: number): Vec2[] {
  const over = (p: Vec2) => s.a * p.x + s.b * p.y + s.c - z;
  return ring.flatMap((p, i) => {
    const q = ring[(i + 1) % ring.length] as Vec2;
    const [u, v] = [over(p), over(q)];
    const t = u / (u - v);
    const cut = u * v < 0 ? [{ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t }] : [];
    return u >= 0 ? [p, ...cut] : cut;
  });
}

/** Konvexní těleso (stěny normálou ven): obal shora; šikmý vršek nese výšku v bodě. */
function convexPart(faces: readonly (readonly Vec3[])[]): Omit<CoverPart, 'glass'> | null {
  const pts = faces.flat();
  const ring = convexHull(pts);
  if (ring.length < 3) return null;
  const top = Math.max(...pts.map((p) => p.z));
  const base = { rings: [ring], box: boxOf(ring), top };
  const flat = faces.every((f) => {
    const s = slopeOfFace(f);
    return !s || Math.abs(s.a) + Math.abs(s.b) < FLAT;
  });
  if (flat) return base;
  const planes = outward(faces.map((f) => [...f])).flatMap((f) => slopeOfFace(f) ?? []);
  return {
    ...base,
    above: (z) => {
      const high = planes.reduce((r, s) => clipAbove(r, s, z), ring);
      return top > z && high.length > 2 ? [{ outer: high, holes: [] }] : [];
    },
    heightAt: (p) => Math.min(top, ...planes.map((s) => s.a * p.x + s.b * p.y + s.c)),
  };
}

interface FromTop {
  readonly shape: ReturnType<typeof meshSilhouette>;
  readonly ray: ReturnType<typeof rayDepth>;
  readonly top: number;
}
const SHAPES = new WeakMap<TriMesh, FromTop>();

/** Síť shora; stejná síť (víc stejných židlí) se počítá jednou. */
function fromTop(m: TriMesh): FromTop {
  const old = SHAPES.get(m);
  if (old) return old;
  const top = m.points.reduce((a, p) => Math.max(a, p.z), -Infinity);
  const out = { shape: meshSilhouette(m, TOP, FULL_DEPTH), ray: rayDepth(m, TOP, FULL_DEPTH.near), top };
  SHAPES.set(m, out);
  return out;
}

/** Umístění, které osu z nechá svislou: převod bodu půdorysu zpět do soustavy sítě a posun výšky. */
function uprightInverse(place: MeshPlacement): { to: (p: Vec2) => Vec2; dz: number } | null {
  const up = place.dir({ x: 0, y: 0, z: 1 });
  if (Math.abs(up.x) + Math.abs(up.y) > 1e-9 || up.z < 0) return null;
  const o = place.point({ x: 0, y: 0, z: 0 });
  const [ex, ey] = [place.point({ x: 1, y: 0, z: 0 }), place.point({ x: 0, y: 1, z: 0 })];
  const [a, b, c, d] = [ex.x - o.x, ey.x - o.x, ex.y - o.y, ey.y - o.y];
  const det = a * d - b * c;
  if (Math.abs(ex.z - o.z) + Math.abs(ey.z - o.z) > 1e-6 || Math.abs(det) < 1e-9) return null;
  return {
    dz: o.z,
    to: (p) => {
      const [x, y] = [p.x - o.x, p.y - o.y];
      return { x: (d * x - b * y) / det, y: (a * y - c * x) / det };
    },
  };
}

const HIGHER = new WeakMap<TriMesh, Map<number, PlanePolygon[]>>();

/** Část sítě výš než `z` shora; stejná síť a výška se počítá jednou (posun kusu výšky nemění). */
function higherMesh(m: TriMesh, z: number): PlanePolygon[] {
  let byZ = HIGHER.get(m);
  if (!byZ) HIGHER.set(m, (byZ = new Map()));
  const key = Math.round(z * 10) / 10;
  const old = byZ.get(key);
  if (old) return old;
  const out = meshSilhouette(m, TOP, { near: FULL_DEPTH.near, far: -key });
  byZ.set(key, out);
  return out;
}

function meshParts(local: TriMesh, place: MeshPlacement): Omit<CoverPart, 'glass'>[] {
  const back = uprightInverse(place);
  const m = back ? local : placedMesh(local, place);
  const { shape, ray, top } = fromTop(m);
  const [to, dz] = back ? [back.to, back.dz] : [(p: Vec2) => p, 0];
  const at = back ? (p: Vec2): Vec2 => place.point({ ...p, z: 0 }) : (p: Vec2) => p;
  const placed = (r: readonly Vec2[]) => r.map(at).map(({ x, y }) => ({ x, y }));
  const above = (z: number) =>
    higherMesh(m, z - dz).map((p) => ({ outer: placed(p.outer), holes: p.holes.map(placed) }));
  return shape.map((poly) => {
    const rings = [poly.outer, ...poly.holes].map(placed);
    return {
      rings,
      box: boxOf(rings[0] ?? []),
      top: top + dz,
      above,
      heightAt: (p) => {
        const d = ray(to(p));
        return d === null ? null : dz - d;
      },
    };
  });
}

type CoverSolid = Pick<CabinetSolid, 'faces' | 'mesh' | 'inside' | 'materialId'>;

/** Díly z těles kusu; vrstva schovaná v potahu se vynechá (je celá pod povrchem). */
export function solidParts(solids: readonly CoverSolid[], isGlass: (materialId: Id | null) => boolean) {
  return solids.flatMap((s): CoverPart[] => {
    if (s.inside) return [];
    const parts = s.mesh ? meshParts(s.mesh.local, s.mesh.place) : [convexPart(s.faces)];
    const glass = isGlass(s.materialId);
    return parts.flatMap((p) => (p ? [glass ? { ...p, glass: true as const } : p] : []));
  });
}
