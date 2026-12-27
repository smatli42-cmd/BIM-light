// Samoprůnik trubky (fronta-nalezu-2 T2-1): dva úseky dráhy, které jsou si blíž než průměr, a přitom nejde o ohyb
// ani o konec přivařený k vlastní noze. Uzavřená dráha (kruh, rám) se svým začátkem dotýkat smí.
import type { Vec3 } from '../covering/frame.ts';
import { add, dot, len, sub } from '../mesh/vec.ts';

const at = (a: readonly Vec3[], i: number) => a[i] as Vec3;
const clamp = (v: number) => Math.min(1, Math.max(0, v));

/** Nejbližší body dvou úseček: poměry na nich a vzdálenost. */
function nearest(a: Vec3, b: Vec3, c: Vec3, d: Vec3) {
  const [u, v, w] = [sub(b, a), sub(d, c), sub(a, c)];
  const [uu, uv, vv, uw, vw] = [dot(u, u), dot(u, v), dot(v, v), dot(u, w), dot(v, w)];
  const den = uu * vv - uv * uv;
  let s = den > 1e-9 * uu * vv ? clamp((uv * vw - vv * uw) / den) : 0;
  const t = clamp((uv * s + vw) / vv);
  s = clamp((uv * t - uw) / uu);
  return { s, t, dist: len(sub(add(a, u, s), add(c, v, t))) };
}

/** Úseky dráhy (pořadí od 0), ve kterých trubka o poloměru r prochází sama sebou; null = neprochází. */
export function tubeCrossing(p: readonly Vec3[], r: number): readonly [number, number] | null {
  const from = [0];
  for (let i = 1; i < p.length; i++) from.push((from[i - 1] as number) + len(sub(at(p, i), at(p, i - 1))));
  const total = from.at(-1) as number;
  const closed = len(sub(at(p, 0), at(p, p.length - 1))) < 2 * r;
  const along = (i: number, k: number) =>
    (from[i] as number) + k * ((from[i + 1] as number) - (from[i] as number));
  for (let i = 0; i + 1 < p.length; i++)
    for (let j = i + 2; j + 1 < p.length; j++) {
      const n = nearest(at(p, i), at(p, i + 1), at(p, j), at(p, j + 1));
      if (n.dist > 1.96 * r) continue;
      const [a, b] = [along(i, n.s), along(j, n.t)];
      // Konec trubky smí dosednout na vlastní nohu; ohyb o poloměru r má mezi dotyky půlkruh.
      if (!closed && (a < 2 * r || b > total - 2 * r)) continue;
      if (Math.min(b - a, closed ? total - (b - a) : Infinity) > Math.PI * r * 1.05) return [i, j];
    }
  return null;
}
