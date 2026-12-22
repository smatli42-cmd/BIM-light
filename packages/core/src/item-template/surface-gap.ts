// Skutečná vzdálenost bodu od stěny přechodu (STAV-tvary-3d Z): stěna = pásy trojúhelníků mezi prstenci. Hledá se jen
// do zadané meze, vzdálené pásy a pole se přeskočí podle obálky.
import type { LoftRing } from './loft-mesh.ts';
import type { Uvw } from './loft-wall.ts';

const at = <T>(a: ArrayLike<T>, i: number): T => a[i] as T;
const sub = (a: Uvw, b: Uvw): Uvw => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const dot = (a: Uvw, b: Uvw) => a.x * b.x + a.y * b.y + a.z * b.z;

/** Nejbližší bod trojúhelníku – druhá mocnina vzdálenosti (Ericson, Real-Time Collision Detection 5.1.5). */
function toTriangle2(p: Uvw, a: Uvw, b: Uvw, c: Uvw): number {
  const [ab, ac, ap] = [sub(b, a), sub(c, a), sub(p, a)];
  const from = (q: Uvw, d: Uvw, t: number) => {
    const e = { x: p.x - q.x - d.x * t, y: p.y - q.y - d.y * t, z: p.z - q.z - d.z * t };
    return dot(e, e);
  };
  const [d1, d2] = [dot(ab, ap), dot(ac, ap)];
  if (d1 <= 0 && d2 <= 0) return dot(ap, ap);
  const bp = sub(p, b);
  const [d3, d4] = [dot(ab, bp), dot(ac, bp)];
  if (d3 >= 0 && d4 <= d3) return dot(bp, bp);
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) return from(a, ab, d1 / (d1 - d3 || 1));
  const cp = sub(p, c);
  const [d5, d6] = [dot(ab, cp), dot(ac, cp)];
  if (d6 >= 0 && d5 <= d6) return dot(cp, cp);
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) return from(a, ac, d2 / (d2 - d6 || 1));
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 >= d3 && d5 >= d6) return from(b, sub(c, b), (d4 - d3) / (d4 - d3 + d5 - d6 || 1));
  const k = 1 / (va + vb + vc);
  const q = {
    x: a.x + (ab.x * vb + ac.x * vc) * k,
    y: a.y + (ab.y * vb + ac.y * vc) * k,
    z: a.z + (ab.z * vb + ac.z * vc) * k,
  };
  const e = sub(p, q);
  return dot(e, e);
}

/** Vzdálenost bodu od stěny, nejvýš `limit`. */
export type WallDistance = (p: Uvw, limit: number) => number;

export function wallDistance(rings: readonly LoftRing[]): WallDistance {
  const n = rings[0]?.pts.length ?? 0;
  const bands = rings.slice(1).map((b, k) => {
    const a = at(rings, k);
    const zs = [...a.pts, ...b.pts].map((p) => p.z);
    // Obálka pole i: x0, x1, y0, y1.
    const box = new Float64Array(4 * n);
    for (let i = 0; i < n; i++) {
      const q = [at(a.pts, i), at(a.pts, (i + 1) % n), at(b.pts, i), at(b.pts, (i + 1) % n)];
      box[4 * i] = Math.min(...q.map((p) => p.x));
      box[4 * i + 1] = Math.max(...q.map((p) => p.x));
      box[4 * i + 2] = Math.min(...q.map((p) => p.y));
      box[4 * i + 3] = Math.max(...q.map((p) => p.y));
    }
    return { a: a.pts, b: b.pts, lo: Math.min(...zs), hi: Math.max(...zs), box };
  });
  return (p, limit) => {
    let best = limit;
    for (const { a, b, lo, hi, box } of bands) {
      if (p.z < lo - best || p.z > hi + best) continue;
      for (let i = 0; i < n; i++) {
        if (p.x < at(box, 4 * i) - best || p.x > at(box, 4 * i + 1) + best) continue;
        if (p.y < at(box, 4 * i + 2) - best || p.y > at(box, 4 * i + 3) + best) continue;
        const j = (i + 1) % n;
        const [a0, a1, b0, b1] = [at(a, i), at(a, j), at(b, i), at(b, j)];
        best = Math.min(best, Math.sqrt(toTriangle2(p, a0, a1, b1)), Math.sqrt(toTriangle2(p, a0, b1, b0)));
      }
    }
    return best;
  };
}
