// Zakončení nosných dílů dole a nahoře (rozhodnutí C6, Archicad *Zakončení konstrukce*): jen tvar konce
// a uložení „nosná na nosnou“ – nosná úroveň je hotová podlaha minus `depth` (skladba podlahy). Žádné tělesové
// operace s deskou (U5): ozub dílu se do desky jen zakreslí (prolnutí řeší téma těles).
import type { StairFloorAt } from '../floors.ts';
import type { Sec } from './frame.ts';
import { box, clipZ } from './frame.ts';
import type { StairEnd } from './types.ts';

/** Nosná úroveň konce (mm nad ±0). */
export const bearingLevel = (floor: number, end: StairEnd, at?: StairFloorAt | null): number =>
  floor - Math.max(0, endDepth(end, at));

/** Hloubka nosné úrovně pod podlahou: z modelu (`auto` a nosná deska nalezena), jinak zadaná. */
export const endDepth = (end: StairEnd, at?: StairFloorAt | null): number =>
  end.auto && at ? at.depth : end.depth;

/**
 * Spodek dílu u nástupu: průřez se ořízne nosnou úrovní (díl na ni dosedne, nikam pod ni nejde).
 * Svislý řez (do líce) a ozub ořezávají stejně; liší se doplňkem `footExtra`.
 */
export const clipFoot = (sec: Sec, zb: number): Sec => clipZ(sec, zb, 1);

export interface EndSpan {
  /** Kde díl končí (u) – rovina první podstupnice dole, poslední hrana nahoře. */
  readonly u: number;
  /** Nosná úroveň a výška dílu (tloušťka desky / výška pásu). */
  readonly level: number;
  readonly height: number;
  /** Horní mez doplňku (pod obkladem / stupnicí). */
  readonly topLimit: number;
}

/**
 * Doplněk zakončení jako průřezy (u, z):
 * - dole `horizontal` = dosedací plocha od nástupu délky `length` (blok od nosné úrovně k hornímu líci);
 * - dole `notch` = nos před nástupem pod nosnou úrovní (výška půl dílu);
 * - nahoře `horizontal` = dosedací plocha za poslední hranou na nosné desce (v tloušťce podlahy);
 * - nahoře `notch` = nos za poslední hranou pod nosnou úrovní (leží na ozubu desky);
 * - `vertical` = nic (svislý řez, do líce).
 */
export function endExtra(end: StairEnd, at: EndSpan, side: 'foot' | 'head'): Sec[] {
  const L = Math.max(0, end.length);
  const nib = Math.max(10, at.height / 2);
  if (end.shape === 'vertical' || L <= 0) return [];
  if (end.shape === 'notch') {
    const [u0, u1] = side === 'foot' ? [at.u - L, at.u] : [at.u, at.u + L];
    return [box(u0, u1, at.level - nib, at.level)].filter((s) => s.length);
  }
  // Dosedací plocha: dole od nástupu dopředu do ramene, nahoře za poslední hranou na desku.
  const top = Math.min(at.level + at.height, at.topLimit);
  return [box(at.u, at.u + L, at.level, top)].filter((s) => s.length);
}
