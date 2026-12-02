// Posun lomené čáry o vzdálenost doleva (kladně) / doprava: vnitřní body v průsečíku posunutých úseků
// (pokos), rovné pokračování jen o normálu. Uzavřená čára (první = poslední bod) se spojí i v prvním bodě.
import { add, cross, dist, leftNormal, mul, norm, sub, type Vec2 } from '../geometry/index.ts';

const normalAt = (pts: readonly Vec2[], i: number): Vec2 =>
  leftNormal(norm(sub(pts[i + 1] as Vec2, pts[i] as Vec2)));

function miter(p: Vec2, a: Vec2, b: Vec2, o: number): Vec2 {
  const na = leftNormal(a);
  const nb = leftNormal(b);
  const c = cross(a, b);
  if (Math.abs(c) < 1e-6) return add(p, mul(na, o));
  // Průsečík přímek p + na·o + a·s a p + nb·o + b·t.
  const d = sub(mul(nb, o), mul(na, o));
  const s = cross(d, b) / c;
  return add(add(p, mul(na, o)), mul(a, s));
}

export function offsetPolyline(pts: readonly Vec2[], o: number): Vec2[] {
  const n = pts.length;
  if (n < 2) return pts.map((p) => ({ ...p }));
  const closed = n > 2 && dist(pts[0] as Vec2, pts[n - 1] as Vec2) < 0.01;
  const dir = (i: number) => norm(sub(pts[i + 1] as Vec2, pts[i] as Vec2));
  return pts.map((p, i) => {
    if (i === 0 && !closed) return add(p, mul(normalAt(pts, 0), o));
    if (i === n - 1 && !closed) return add(p, mul(normalAt(pts, n - 2), o));
    const a = i === 0 || i === n - 1 ? dir(n - 2) : dir(i - 1);
    const b = i === 0 || i === n - 1 ? dir(0) : dir(i);
    return miter(p, a, b, o);
  });
}
