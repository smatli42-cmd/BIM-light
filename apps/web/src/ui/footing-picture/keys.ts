// Klíče měr v obrázcích základového pasu: díl v náhledu, jeho kóta a pole vpravo mají stejný klíč. Číslo části
// je její pořadí shora od 1.
import type { FootingType, Model } from '@bim-light/core';

export interface FootingPicture {
  readonly m: Model;
  readonly t: FootingType;
}

/** Část, její šířka, přesahy a horní stupeň. */
export const partKey = (i: number): string => `l${i + 1}`;
export const widthKey = (i: number): string => `w${i + 1}`;
export const overKey = (i: number): string => `o${i + 1}`;
export const stepKey = (i: number): string => `s${i + 1}`;
export const leftKey = (k: string): string => `${k}l`;
export const rightKey = (k: string): string => `${k}r`;
/** Pevná šířka – kóta celkové šířky, která jde přepsat. */
export const fixedKey = (k: string): string => `${k}f`;

/** Číslo části z klíče dílu nebo míry („w2“, „o2l“ → 1). */
export function partOfKey(key: string): number | null {
  const n = /^[lwos](\d+)[lrf]?$/.exec(key)?.[1];
  return n ? Number(n) - 1 : null;
}
