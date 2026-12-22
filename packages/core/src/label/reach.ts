// Dosah popisky v daném směru: podle něj stojí popiska celá před lícem stěny (okna, dveře, značka stěny).
import { sub, type Vec2 } from '../geometry/index.ts';
import type { LabelLayout } from './layout.ts';

const dot = (a: Vec2, b: Vec2) => a.x * b.x + a.y * b.y;

/** Kam až popiska sahá od bodu `from` ve směru `dir` (mm výkresu). */
export function labelReach(l: LabelLayout, from: Vec2, dir: Vec2): number {
  const [shape, ...rest] = l.areas;
  // Kolečko přesně, ne podle mnohoúhelníku, kterým se kreslí.
  const areas = l.radius === null || !shape ? l.areas : rest;
  const round = l.radius === null ? [] : [dot(sub(l.center, from), dir) + l.radius];
  const all = [...round, ...areas.flat().map((q) => dot(sub(q, from), dir))];
  return all.length ? Math.max(...all) : 0;
}
