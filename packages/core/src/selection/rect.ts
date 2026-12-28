// Obdélník výběru a dotyk mnohoúhelníku s ním (výběr rámečkem, přiblížení na výkres).
import type { Vec2 } from '../geometry/index.ts';
import { pointInPolygon } from './pick.ts';

export interface Rect {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

export const rectOf = (a: Vec2, b: Vec2): Rect => ({
  x0: Math.min(a.x, b.x),
  y0: Math.min(a.y, b.y),
  x1: Math.max(a.x, b.x),
  y1: Math.max(a.y, b.y),
});

export function boundsOf(points: readonly Vec2[]): Rect {
  // Bez Math.min(...xs): nad ~100 000 body by volání spadlo (nález 07-5).
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const p of points) {
    x0 = Math.min(x0, p.x);
    y0 = Math.min(y0, p.y);
    x1 = Math.max(x1, p.x);
    y1 = Math.max(y1, p.y);
  }
  return { x0, y0, x1, y1 };
}

export const inRect = (p: Vec2, r: Rect) => p.x >= r.x0 && p.x <= r.x1 && p.y >= r.y0 && p.y <= r.y1;

function segmentsCross(a: Vec2, b: Vec2, c: Vec2, d: Vec2): boolean {
  const o = (p: Vec2, q: Vec2, r: Vec2) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  return o(a, b, c) * o(a, b, d) <= 0 && o(c, d, a) * o(c, d, b) <= 0;
}

/** Protíná mnohoúhelník obdélník (nebo leží celý uvnitř / obdélník v něm)? */
/** Dotkne se lomená čára (body po řadě, bez výplně) obdélníku? Obdélník uvnitř uzavřené čáry ne. */
export function chainTouchesRect(pts: readonly Vec2[], r: Rect): boolean {
  if (pts.some((p) => inRect(p, r))) return true;
  const c: Vec2[] = [
    { x: r.x0, y: r.y0 },
    { x: r.x1, y: r.y0 },
    { x: r.x1, y: r.y1 },
    { x: r.x0, y: r.y1 },
  ];
  for (let i = 1; i < pts.length; i++)
    for (let k = 0; k < 4; k++)
      if (segmentsCross(pts[i - 1] as Vec2, pts[i] as Vec2, c[k] as Vec2, c[(k + 1) % 4] as Vec2))
        return true;
  return false;
}

export function polygonTouchesRect(poly: readonly Vec2[], r: Rect): boolean {
  if (poly.some((p) => inRect(p, r))) return true;
  const c: Vec2[] = [
    { x: r.x0, y: r.y0 },
    { x: r.x1, y: r.y0 },
    { x: r.x1, y: r.y1 },
    { x: r.x0, y: r.y1 },
  ];
  if (c.some((p) => pointInPolygon(p, poly))) return true;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i] as Vec2;
    const b = poly[(i + 1) % poly.length] as Vec2;
    for (let k = 0; k < 4; k++) if (segmentsCross(a, b, c[k] as Vec2, c[(k + 1) % 4] as Vec2)) return true;
  }
  return false;
}
