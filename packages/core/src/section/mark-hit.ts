// Zásah značky řezu kurzorem: šipka (klik otočí směr) nebo čára, konec a písmeno (výběr a tah). Chytá se to, co je nakreslené.
import type { Primitive } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';

export type MarkPart = 'arrow' | 'line';

function distTo(p: Vec2, a: Vec2, b: Vec2): number {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(a.x + t * dx - p.x, a.y + t * dy - p.y);
}

/** Vzdálenost bodu od nakresleného prvku; u písmene od jeho okraje. */
function away(q: Primitive, p: Vec2, scale: number): number {
  if (q.kind === 'text')
    return Math.max(0, Math.hypot(q.at.x - p.x, q.at.y - p.y) - (q.heightMm * scale) / 2);
  const pts = q.kind === 'line' ? q.points : q.kind === 'fill' ? q.polygon : [];
  const ring = q.kind === 'fill' ? [...pts, pts[0] as Vec2] : pts;
  return Math.min(Infinity, ...ring.slice(1).map((b, i) => distTo(p, ring[i] as Vec2, b)));
}

/** Část značky pod bodem p (do `tol` mm); konec čáry má přednost před patou šipky. */
export function markPartAt(
  prims: readonly Primitive[],
  p: Vec2,
  tol: number,
  scale: number,
): MarkPart | null {
  const near = (arrow: boolean) =>
    Math.min(
      Infinity,
      ...prims.filter((q) => (q.source.role === 'šipka řezu') === arrow).map((q) => away(q, p, scale)),
    );
  const [head, line] = [near(true), near(false)];
  if (Math.min(head, line) > tol) return null;
  // Pata šipky je na konci čáry: shodná vzdálenost (i s chybou zaokrouhlení) patří čáře.
  return head < line - 0.01 ? 'arrow' : 'line';
}
