// Výška dílů kusu v bodě půdorysu.
import type { Vec2 } from '../geometry/index.ts';
import type { CoverPart } from './types.ts';

function inRings(rings: CoverPart['rings'], p: Vec2): boolean {
  let inside = false;
  for (const r of rings)
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const [a, b] = [r[i] as Vec2, r[j] as Vec2];
      if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
    }
  return inside;
}

/** Výška dílu v bodě; null = bod mimo díl (i v jeho otvoru). */
export function partHeight(part: CoverPart, p: Vec2): number | null {
  const b = part.box;
  if (p.x < b.x0 || p.x > b.x1 || p.y < b.y0 || p.y > b.y1 || !inRings(part.rings, p)) return null;
  return part.heightAt ? part.heightAt(p) : part.top;
}

/** Nejvyšší díl v bodě; null = žádný. */
export function heightAt(parts: readonly CoverPart[], p: Vec2): number | null {
  let best: number | null = null;
  for (const part of parts) {
    if (best !== null && part.top <= best) continue;
    const h = partHeight(part, p);
    if (h !== null && (best === null || h > best)) best = h;
  }
  return best;
}
