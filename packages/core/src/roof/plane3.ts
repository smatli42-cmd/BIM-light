// Roviny v prostoru pro tělesa střech (solids.ts, join.ts): n·p = k, průsečík tří rovin, svislá rovina
// přes průsečnici dvou rovin. Jen výpočet.
import type { Vec3 } from '../covering/frame.ts';

export interface Plane3 {
  readonly n: Vec3;
  readonly k: number;
}

export const dot3 = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;
export const cross3 = (a: Vec3, b: Vec3): Vec3 => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});
const det3 = (a: Vec3, b: Vec3, c: Vec3) => dot3(a, cross3(b, c));

/** Průsečík tří rovin (Cramerovo pravidlo), null = rovnoběžné. */
export function solve(a: Plane3, b: Plane3, c: Plane3): Vec3 | null {
  const det = det3(a.n, b.n, c.n);
  if (Math.abs(det) < 1e-6) return null;
  // Determinant s nahrazeným sloupcem: řádky = roviny, sloupec i = pravé strany.
  const m = (i: 'x' | 'y' | 'z') => {
    const rows = [a, b, c].map((p) => ({ ...p.n, [i]: p.k }));
    const [r0, r1, r2] = rows as [Vec3, Vec3, Vec3];
    return det3(r0, r1, r2);
  };
  return { x: m('x') / det, y: m('y') / det, z: m('z') / det };
}

/** Bod a směr průsečnice dvou rovin; null = rovnoběžné. */
export function meetLine(a: Plane3, b: Plane3): { p: Vec3; dir: Vec3 } | null {
  const dir = cross3(a.n, b.n);
  const len = Math.hypot(dir.x, dir.y, dir.z);
  if (len < 1e-9) return null;
  const u = { x: dir.x / len, y: dir.y / len, z: dir.z / len };
  const p = solve(a, b, { n: u, k: 0 });
  return p ? { p, dir: u } : null;
}

/** Svislá rovina obsahující průsečnici dvou rovin (průsečnice nesmí být svislá). */
export function verticalThrough(a: Plane3, b: Plane3): Plane3 | null {
  const l = meetLine(a, b);
  if (!l) return null;
  const h = Math.hypot(l.dir.x, l.dir.y);
  if (h < 1e-9) return null;
  const n = { x: l.dir.y / h, y: -l.dir.x / h, z: 0 };
  return { n, k: dot3(n, l.p) };
}

/** Rovina přes dvě rovnoběžné přímky (bod a společný směr). */
export function planeThrough(p0: Vec3, p1: Vec3, dir: Vec3): Plane3 | null {
  const n0 = cross3({ x: p1.x - p0.x, y: p1.y - p0.y, z: p1.z - p0.z }, dir);
  const len = Math.hypot(n0.x, n0.y, n0.z);
  if (len < 1e-9) return null;
  const n = { x: n0.x / len, y: n0.y / len, z: n0.z / len };
  return { n, k: dot3(n, p0) };
}
