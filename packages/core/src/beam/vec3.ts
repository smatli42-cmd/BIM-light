// Vektory ve 3D pro geometrii trámu (mm).
import type { Vec3 } from '../covering/frame.ts';

export const sub3 = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
export const add3 = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
export const mul3 = (a: Vec3, k: number): Vec3 => ({ x: a.x * k, y: a.y * k, z: a.z * k });
export const dot3 = (a: Vec3, b: Vec3): number => a.x * b.x + a.y * b.y + a.z * b.z;
export const cross3 = (a: Vec3, b: Vec3): Vec3 => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});
export const len3 = (a: Vec3): number => Math.hypot(a.x, a.y, a.z);
export const norm3 = (a: Vec3): Vec3 => mul3(a, 1 / (len3(a) || 1));

/** Rovina: bod a jednotková normála (ven z tělesa). */
export interface Plane {
  readonly p: Vec3;
  readonly n: Vec3;
}

/** Ořízne mnohoúhelník poloprostorem fn(p) ≥ 0 (Sutherland–Hodgman). */
export function clipPoly(poly: readonly Vec3[], fn: (p: Vec3) => number): Vec3[] {
  const out: Vec3[] = [];
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length] as Vec3;
    const [fp, fq] = [fn(p), fn(q)];
    if (fp >= 0) out.push(p);
    if (fp >= 0 !== fq >= 0) out.push(add3(p, mul3(sub3(q, p), fp / (fp - fq))));
  });
  return out;
}

/** Body ležící v rovině seřazené kolem těžiště (nová stěna tělesa po řezu). */
export function capPolygon(pts: readonly Vec3[], n: Vec3): Vec3[] {
  const uniq: Vec3[] = [];
  for (const p of pts) if (!uniq.some((q) => len3(sub3(p, q)) < 1e-6)) uniq.push(p);
  if (uniq.length < 3) return [];
  const c = mul3(uniq.reduce(add3, { x: 0, y: 0, z: 0 }), 1 / uniq.length);
  const u = norm3(sub3(uniq[0] as Vec3, c));
  const v = cross3(n, u);
  const ang = (p: Vec3) => Math.atan2(dot3(sub3(p, c), v), dot3(sub3(p, c), u));
  return [...uniq].sort((a, b) => ang(a) - ang(b));
}

/** Objem konvexního tělesa ze stěn (součet jehlanů z těžiště). */
export function convexVolume(faces: readonly (readonly Vec3[])[]): number {
  const pts = faces.flat();
  if (!pts.length) return 0;
  const c = mul3(pts.reduce(add3, { x: 0, y: 0, z: 0 }), 1 / pts.length);
  let v = 0;
  for (const f of faces)
    for (let i = 1; i + 1 < f.length; i++) {
      const [a, b, d] = [f[0] as Vec3, f[i] as Vec3, f[i + 1] as Vec3];
      v += Math.abs(dot3(sub3(a, c), cross3(sub3(b, c), sub3(d, c)))) / 6;
    }
  return v;
}
