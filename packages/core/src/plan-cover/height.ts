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

/** Nejbližší bod obrysu dílu a vzdálenost k němu. */
function onRing(part: CoverPart, p: Vec2): { readonly q: Vec2; readonly d: number } {
  let best = { q: p, d: Infinity };
  for (const r of part.rings)
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const [a, b] = [r[j] as Vec2, r[i] as Vec2];
      const [dx, dy] = [b.x - a.x, b.y - a.y];
      const len = dx * dx + dy * dy;
      const t = len ? Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len)) : 0;
      const q = { x: a.x + t * dx, y: a.y + t * dy };
      const d = Math.hypot(p.x - q.x, p.y - q.y);
      if (d < best.d) best = { q, d };
    }
  return best;
}

/** O kolik smí být díl dál než nejbližší, aby se bral za stejně blízký (mm) – noha a opěradlo na téže hraně. */
const TIE = 1;

/** Díl nejblíž bodu mimo kus a jeho výška tam; ze stejně blízkých ten nejvyšší. */
export function nearestPart(parts: readonly CoverPart[], p: Vec2): { part: CoverPart; h: number } | null {
  const near = parts.map((part) => ({ part, ...onRing(part, p) }));
  const d = near.reduce((a, x) => Math.min(a, x.d), Infinity);
  let best: { part: CoverPart; h: number } | null = null;
  for (const x of near) {
    if (x.d > d + TIE) continue;
    // Výška nerovného dílu těsně za jeho obrysem.
    const k = x.d > 0 ? 1 + TIE / x.d : 1;
    const inner = { x: p.x + (x.q.x - p.x) * k, y: p.y + (x.q.y - p.y) * k };
    const h = partHeight(x.part, inner) ?? x.part.top;
    if (!best || h > best.h) best = { part: x.part, h };
  }
  return best;
}

/** Bod dílu, i přesně na jeho obrysu. */
const reaches = (part: CoverPart, p: Vec2) => partHeight(part, p) !== null || onRing(part, p).d < 0.1;

/** Leží díl `x` celý pod plným vodorovným dílem `y` (noha pod sedákem)? Výšku shora pak neurčuje. */
function isUnder(x: CoverPart, y: CoverPart): boolean {
  if (y.heightAt || y.glass || y.rings.length > 1 || y.top < x.top) return false;
  const [a, b] = [x.box, y.box];
  const boxed = a.x0 >= b.x0 - 0.1 && a.x1 <= b.x1 + 0.1 && a.y0 >= b.y0 - 0.1 && a.y1 <= b.y1 + 0.1;
  return boxed && (x.rings[0] ?? []).every((p) => reaches(y, p));
}

/** Jen díly, které jsou shora aspoň kouskem vidět; ze dvou stejných zůstane první. */
export const topParts = (parts: readonly CoverPart[]): CoverPart[] =>
  parts.filter((x, i) => !parts.some((y, j) => i !== j && isUnder(x, y) && (j < i || !isUnder(y, x))));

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
