// Posun, natočení a zrcadlení sítě: trojúhelníky a hrany se sdílejí, přepočítají se jen body. Zrcadlená síť má
// obrácené pořadí trojúhelníků; počítá se jednou na síť (sto zrcadlených kusů = jedno obrácení).
import type { Vec3 } from '../covering/frame.ts';
import { flipTriangles } from './check.ts';
import type { TriMesh } from './types.ts';

const FLIPPED = new WeakMap<readonly number[], readonly number[]>();

export function flippedTriangles(t: readonly number[]): readonly number[] {
  const old = FLIPPED.get(t);
  if (old) return old;
  const out = flipTriangles(t);
  FLIPPED.set(t, out);
  return out;
}

/** Síť s body převedenými funkcí `to`; `mirror` = převod obrací orientaci (zrcadlení). */
export const mapMesh = (m: TriMesh, to: (p: Vec3) => Vec3, mirror = false): TriMesh => ({
  points: m.points.map(to),
  triangles: mirror ? flippedTriangles(m.triangles) : m.triangles,
  edges: m.edges,
  ...(m.always && { always: m.always }),
  ...(m.folds && { folds: m.folds }),
  ...(m.seams && { seams: m.seams.map((l) => l.map(to)) }),
});

/** Obálka bodů (počátek a rozměry). */
export function pointsBox(pts: readonly Vec3[]) {
  const lo = { x: Infinity, y: Infinity, z: Infinity };
  const hi = { x: -Infinity, y: -Infinity, z: -Infinity };
  for (const p of pts)
    for (const k of ['x', 'y', 'z'] as const) {
      lo[k] = Math.min(lo[k], p[k]);
      hi[k] = Math.max(hi[k], p[k]);
    }
  return { ...lo, dx: hi.x - lo.x, dy: hi.y - lo.y, dz: hi.z - lo.z };
}
