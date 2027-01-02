// Zakrývání se ptá na hloubku téhož bodu kreslené hrany znovu pro každou plochu, která může být před ní; u konců hrany
// se oba body střídají.
import type { Vec2 } from '../geometry/index.ts';

/** Výsledky pro poslední dva body; týž bod = týž objekt (body se nemění). Jen pro funkce závislé na samotném bodu. */
export function lastPoint(depth: (p: Vec2) => number): (p: Vec2) => number {
  let [last, older]: (Vec2 | null)[] = [null, null];
  let [known, before] = [0, 0];
  return (p) => {
    if (p === last) return known;
    if (p === older) return before;
    const d = depth(p);
    [older, before] = [last, known];
    [last, known] = [p, d];
    return d;
  };
}
