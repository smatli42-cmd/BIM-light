// Zaměření proti ČÚZK (navrh-teren 3.2): obvyklý rozdíl, rozptyl a body mimo. Je to jen kontrola, nic se nemění.
import type { SurveyPoint } from '../survey-types.ts';
import type { Ground } from './checks.ts';
import { median } from './coords.ts';
import { isUsed } from './points.ts';

export interface Compared {
  readonly diffs: readonly { readonly index: number; readonly d: number }[];
  /** Obvyklý rozdíl a obvyklá odchylka od něj (m). */
  readonly median: number;
  readonly spread: number;
  /** Počet bodů dál než 0,3 / 0,5 / 1 m. */
  readonly over: { readonly d03: number; readonly d05: number; readonly d1: number };
  /** Indexy bodů mimo ostatní. */
  readonly outliers: readonly number[];
  /** ok = sedí, jadran = nejspíš starý výškový systém, shift = celý soubor posunutý o jiné číslo. */
  readonly verdict: 'ok' | 'jadran' | 'shift';
}

export function compareWith(points: readonly SurveyPoint[], ground: Ground, shiftZ = 0): Compared | null {
  const diffs = points.flatMap((p, index) => {
    const g = isUsed(p) ? ground(p.e, p.n) : null;
    return g === null ? [] : [{ index, d: (p.z as number) + shiftZ - g }];
  });
  if (diffs.length < 3) return null;
  const mid = median(diffs.map((x) => x.d));
  const spread = median(diffs.map((x) => Math.abs(x.d - mid)));
  const over = (limit: number) => diffs.filter((x) => Math.abs(x.d) > limit).length;
  const far = Math.max(0.6, 3 * spread);
  const steady = spread < 0.15;
  return {
    diffs,
    median: Math.round(mid * 100) / 100,
    spread: Math.round(spread * 100) / 100,
    over: { d03: over(0.3), d05: over(0.5), d1: over(1) },
    outliers: diffs.filter((x) => Math.abs(x.d - mid) > far).map((x) => x.index),
    verdict: steady && mid > 0.3 && mid < 0.5 ? 'jadran' : Math.abs(mid) > 0.3 ? 'shift' : 'ok',
  };
}
