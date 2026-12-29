// Dlouhé seznamy (revize 12-29): `Math.min(...xs)` a `out.push(...xs)` předají každý prvek jako parametr funkce
// a nad ~100 000 prvky spadnou. Seznam, jehož délka roste s modelem, se prochází.

/** Nejmenší z čísel; prázdný seznam = `start` (výchozí ∞). */
export function minOf(list: Iterable<number>, start = Infinity): number {
  let r = start;
  for (const v of list) r = Math.min(r, v);
  return r;
}

/** Největší z čísel; prázdný seznam = `start` (výchozí −∞). */
export function maxOf(list: Iterable<number>, start = -Infinity): number {
  let r = start;
  for (const v of list) r = Math.max(r, v);
  return r;
}

/** Připojí na konec seznamu všechny prvky druhého. */
export function pushAll<T>(to: T[], list: Iterable<T>): void {
  for (const v of list) to.push(v);
}
