// Půdorysné obrysy kvádru a válce tělesa šablony v soustavě kusu.
import type { Vec2 } from '../geometry/index.ts';
import type { ItemBox } from './types.ts';

/** Počet stran válce (krytka průchodky). */
const ROUND_SIDES = 24;

export const rectRing = (b: ItemBox): Vec2[] => [
  { x: b.x, y: b.y },
  { x: b.x + b.dx, y: b.y },
  { x: b.x + b.dx, y: b.y + b.dy },
  { x: b.x, y: b.y + b.dy },
];

export const roundRing = (b: ItemBox): Vec2[] =>
  Array.from({ length: ROUND_SIDES }, (_, i) => {
    const t = (2 * Math.PI * i) / ROUND_SIDES;
    return { x: b.x + (b.dx / 2) * (1 + Math.cos(t)), y: b.y + (b.dy / 2) * (1 + Math.sin(t)) };
  });
