// Dotyk dvou mnohoúhelníků a průsečík úsečky s mnohoúhelníkem (popiska prvku a obrys kusu).
import type { Vec2 } from './vec.ts';

/** Podíl úsečky a–b, ve kterém protne úsek c–d; null = neprotne. */
function hitParam(a: Vec2, b: Vec2, c: Vec2, d: Vec2): number | null {
  const u = { x: b.x - a.x, y: b.y - a.y };
  const e = { x: d.x - c.x, y: d.y - c.y };
  const den = u.x * e.y - u.y * e.x;
  if (Math.abs(den) < 1e-9) return null;
  const q = { x: c.x - a.x, y: c.y - a.y };
  const t = (q.x * e.y - q.y * e.x) / den;
  const w = (q.x * u.y - q.y * u.x) / den;
  return t >= 0 && t <= 1 && w >= -1e-9 && w <= 1 + 1e-9 ? t : null;
}

/** První / poslední průsečík úsečky a–b s obrysem jako podíl její délky; null = obrys neprotne. */
export function segmentPolygonHit(
  a: Vec2,
  b: Vec2,
  poly: readonly Vec2[],
  which: 'first' | 'last',
): number | null {
  const hits = poly.flatMap((c, i) => {
    const t = hitParam(a, b, c, poly[(i + 1) % poly.length] as Vec2);
    return t === null ? [] : [t];
  });
  if (!hits.length) return null;
  return which === 'first' ? Math.min(...hits) : Math.max(...hits);
}

function inside(p: Vec2, poly: readonly Vec2[]): boolean {
  let odd = false;
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length] as Vec2;
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) odd = !odd;
  });
  return odd;
}

/** Mají mnohoúhelníky společný bod (protínají se, nebo je jeden v druhém)? */
export function polygonsTouch(a: readonly Vec2[], b: readonly Vec2[]): boolean {
  if (a.some((p) => inside(p, b)) || b.some((p) => inside(p, a))) return true;
  return a.some((p, i) => segmentPolygonHit(p, a[(i + 1) % a.length] as Vec2, b, 'first') !== null);
}
