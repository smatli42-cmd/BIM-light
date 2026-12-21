// Čtení hodnot záznamu DXF podle kódu skupiny. Nečíselná nebo nesmyslně velká hodnota = poškozená entita,
// která se přeskočí s hlášením (nikdy nedoputuje do modelu jako NaN).
import type { Vec2 } from '../geometry/index.ts';
import type { Pair, Rec } from './types.ts';

/** Entita má nečitelné hodnoty. */
export class BadEntity extends Error {}

/** Největší souřadnice (S-JTSK v mm je do 1,3 · 10⁹). */
const MAX = 1e11;

export function toNumber(v: string): number {
  const n = Number(v.trim() || NaN);
  if (!Number.isFinite(n) || Math.abs(n) > MAX) throw new BadEntity(v);
  return n;
}

export const strOf = (r: Rec, code: number): string | undefined => r.pairs.find(([c]) => c === code)?.[1];

export function numOf(r: Rec, code: number, fallback: number): number {
  const v = strOf(r, code);
  return v === undefined ? fallback : toNumber(v);
}

/** Číslo, které entita mít musí. */
export function need(r: Rec, code: number): number {
  const v = strOf(r, code);
  if (v === undefined) throw new BadEntity(`chybí ${code}`);
  return toNumber(v);
}

export const pointOf = (r: Rec, code: number): Vec2 => ({ x: need(r, code), y: need(r, code + 10) });

export const flag = (r: Rec, code: number, bit: number): boolean => (numOf(r, code, 0) & bit) !== 0;

/** Body zapsané opakováním kódů (10 / 20 …) v pořadí. */
export function pointsOf(pairs: readonly Pair[], code: number): Vec2[] {
  const out: Vec2[] = [];
  let x: number | null = null;
  for (const [c, v] of pairs) {
    if (c === code) x = toNumber(v);
    else if (c === code + 10 && x !== null) {
      out.push({ x, y: toNumber(v) });
      x = null;
    }
  }
  return out;
}

export const numbersOf = (pairs: readonly Pair[], code: number): number[] =>
  pairs.filter(([c]) => c === code).map(([, v]) => toNumber(v));
