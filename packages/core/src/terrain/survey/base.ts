// Zkrácené výšky „49.57“ místo 249,57 (navrh-teren 3.2): kolik stovek přičíst podle okolí z ČÚZK.
import type { Ground } from './checks.ts';
import { median } from './coords.ts';

/** Nejnižší výška v ČR je 115 m: co je níž, je zkrácené o stovky. */
export const LOWEST = 115;

export interface Based {
  readonly add: (z: number, e: number, n: number) => number;
  readonly base: number;
  readonly ask: boolean;
}

export function baseOf(
  list: readonly { z: number; e: number; n: number }[],
  o: { readonly base?: number | undefined; readonly ground?: Ground | undefined },
): Based {
  const fixed = o.base;
  if (fixed !== undefined) return { add: () => fixed, base: fixed, ask: false };
  const none = { add: () => 0, base: 0, ask: false };
  if (!list.length || median(list.map((p) => p.z)) >= LOWEST) return none;
  const hundreds = (z: number, e: number, n: number) => {
    const g = o.ground?.(e, n);
    return g === null || g === undefined ? null : Math.round((g - z) / 100) * 100;
  };
  const got = list.flatMap((p) => hundreds(p.z, p.e, p.n) ?? []);
  if (got.length < Math.min(3, list.length)) return { ...none, ask: true };
  const base = median(got);
  // Svah přes celou stovku (299,5 → 300,8 psané 99.5 a 00.8): stovky podle místa.
  const add = (z: number, e: number, n: number) => {
    const own = hundreds(z, e, n) ?? base;
    return z < 100 && Math.abs(own - base) === 100 && Math.abs((o.ground?.(e, n) ?? 0) - z - own) < 5
      ? own
      : base;
  };
  return { add, base, ask: false };
}
