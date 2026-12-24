// Prodloužení obrysu napojeného stropu ke střeše (pokyn uživatele 2026-12-01, vzor Archicad).
import type { Vec2 } from '../geometry/index.ts';
import type { RoofJoint } from './joint.ts';

/**
 * Obrys stropu prodloužený ke střeše: vrcholy, které leží nejdál po spádu napojené roviny (hrana rovnoběžná
 * s okapem), se posunou po spádu až za okap; pokos pak strop ořízne. Strop přes střechu se jen ořízne.
 */
export function stretchedOutline(outline: readonly Vec2[], joints: readonly RoofJoint[]): Vec2[] {
  let pts = [...outline];
  for (const j of joints) {
    const proj = pts.map((p) => p.x * j.down.x + p.y * j.down.y);
    const max = Math.max(...proj);
    const move = Math.max(0, j.reach - max) + 1000;
    pts = pts.map((p, i) =>
      (proj[i] as number) > max - 1 ? { x: p.x + j.down.x * move, y: p.y + j.down.y * move } : p,
    );
  }
  return pts;
}
