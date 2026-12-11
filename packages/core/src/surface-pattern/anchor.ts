// Automatické ukotvení vzoru vodorovné plochy (navrh-povrchove-srafy 6.1).
import type { Vec2 } from '../geometry/index.ts';
import type { PlanAnchor } from './mesh.ts';

/** Začátek a směr (°) nejdelší hrany obrysu – ukotvení vzoru desky (navrh 6.1). */
export function longestEdge(outline: readonly Vec2[]): PlanAnchor {
  let best = { origin: outline[0] ?? { x: 0, y: 0 }, angle: 0, len: -1 };
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % outline.length] as Vec2;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len > best.len) best = { origin: a, angle: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI, len };
  });
  return { origin: best.origin, angle: best.angle };
}
