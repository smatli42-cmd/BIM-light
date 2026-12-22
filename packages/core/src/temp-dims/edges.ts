// Hrany obrysu s normálou ven – společný základ kusu i překážek dočasných kót.
import type { Vec2 } from '../geometry/index.ts';
import type { FacingEdge } from './types.ts';

/** Hrany obrysu s normálou ven; `inside` = hmota je kolem obrysu (hrany plochy, na které kus leží). */
export function facingEdges(ring: readonly Vec2[], inside = false): FacingEdge[] {
  const next = (i: number) => ring[(i + 1) % ring.length] as Vec2;
  const area = ring.reduce((s, p, i) => s + p.x * next(i).y - next(i).x * p.y, 0);
  const sign = (area >= 0 ? 1 : -1) * (inside ? -1 : 1);
  return ring.flatMap((a, i) => {
    const b = next(i);
    const l = Math.hypot(b.x - a.x, b.y - a.y);
    if (l < 1e-6) return [];
    return [{ a, b, n: { x: (sign * (b.y - a.y)) / l, y: (sign * (a.x - b.x)) / l } }];
  });
}
