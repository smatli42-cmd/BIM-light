// Klíče měr v obrázcích základů: díl v náhledu, jeho kóta a pole vpravo mají stejný klíč. Číslo části
// je její pořadí shora od 1.
import type { FootingType, Model } from '@bim-light/core';

export interface FootingPicture {
  readonly m: Model;
  readonly t: FootingType;
}

/** Část, její šířka, přesahy, horní stupeň (šířka nahoře), svislá část a zkosení. */
export const partKey = (i: number): string => `l${i + 1}`;
export const widthKey = (i: number): string => `w${i + 1}`;
export const overKey = (i: number): string => `o${i + 1}`;
export const stepKey = (i: number): string => `s${i + 1}`;
export const uprightKey = (i: number): string => `v${i + 1}`;
export const taperKey = (i: number): string => `z${i + 1}`;
export const leftKey = (k: string): string => `${k}l`;
export const rightKey = (k: string): string => `${k}r`;
/** Pevná šířka – kóta celkové šířky, která jde přepsat. */
export const fixedKey = (k: string): string => `${k}f`;

/** Patka: šířka, délka, výška a horní stupeň hlavní části, podkladní vrstva podle pořadí. */
export const PAD_WIDTH = 'w';
export const PAD_LENGTH = 'wl';
export const PAD_HEIGHT = 'hh';
export const PAD_STEP = 'st';
/** Zkosená patka: délka nahoře, výška svislé části a výška zkosení. */
export const PAD_TOP_LENGTH = 'stl';
export const PAD_UPRIGHT = 'hv';
export const PAD_TAPER = 'hz';
export const underKey = (i: number): string => `u${i + 1}`;

/** Zemnicí pásek a vrstvy izolace základu (od zdiva ven). */
export const EARTH = 'zem';
export const coverKey = (i: number): string => `iz${i + 1}`;

/** Číslo části z klíče dílu nebo míry („w2“, „o2l“ → 1). */
export function partOfKey(key: string): number | null {
  const n = /^[lwosvz](\d+)[lrf]?$/.exec(key)?.[1];
  return n ? Number(n) - 1 : null;
}
