// Názvy dílů vikýře v hláškách; levá a pravá bočnice při pohledu na čelo zvenku.
import type { DormerPart } from './types.ts';

export const PART_NAMES: Readonly<Record<DormerPart, string>> = {
  front: 'čelo vikýře',
  cheekA: 'levá bočnice',
  cheekB: 'pravá bočnice',
  roof: 'střecha vikýře',
  hole: 'otvor v hlavní střeše',
};

/** Název na začátku věty. */
export const partTitle = (key: DormerPart): string =>
  PART_NAMES[key].charAt(0).toUpperCase() + PART_NAMES[key].slice(1);
