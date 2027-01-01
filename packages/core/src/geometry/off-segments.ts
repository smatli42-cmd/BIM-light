// Úsečka bez částí, které leží na jiných úsečkách (spáry spojeného materiálu, čára tenké vrstvy u obrysu).
import type { Vec2 } from './vec.ts';

export type Seg = readonly [Vec2, Vec2];

/** Úsek parametru (0–1) úsečky a–b, který leží na úsečce s (do vzdálenosti `tol`); null = neleží. */
function onSegment(a: Vec2, b: Vec2, s: Seg, tol: number): [number, number] | null {
  const d = { x: b.x - a.x, y: b.y - a.y };
  const len = Math.hypot(d.x, d.y);
  if (len < 1e-9) return null;
  const off = (p: Vec2) => Math.abs((p.x - a.x) * d.y - (p.y - a.y) * d.x) / len;
  if (off(s[0]) > tol || off(s[1]) > tol) return null;
  const t = (p: Vec2) => ((p.x - a.x) * d.x + (p.y - a.y) * d.y) / (len * len);
  const lo = Math.max(0, Math.min(t(s[0]), t(s[1])));
  const hi = Math.min(1, Math.max(t(s[0]), t(s[1])));
  return hi - lo > tol / len ? [lo, hi] : null;
}

/** Části úsečky a–b mimo úsečky `others`. */
export function offSegments(a: Vec2, b: Vec2, others: readonly Seg[], tol: number): [Vec2, Vec2][] {
  const cuts = others
    .map((s) => onSegment(a, b, s, tol))
    .filter((c): c is [number, number] => c !== null)
    .sort((x, y) => x[0] - y[0]);
  if (!cuts.length) return [[a, b]];
  const at = (t: number): Vec2 => (t ? { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t } : a);
  const out: [Vec2, Vec2][] = [];
  let from = 0;
  for (const [lo, hi] of cuts) {
    if (lo > from + 1e-9) out.push([at(from), at(lo)]);
    from = Math.max(from, hi);
  }
  if (from < 1 - 1e-9) out.push([at(from), b]);
  return out;
}
