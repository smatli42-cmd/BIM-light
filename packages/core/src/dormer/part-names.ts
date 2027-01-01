// Názvy dílů vikýře v hláškách; levá a pravá bočnice při pohledu na čelo zvenku.
import type { DormerPart } from './types.ts';

export const PART_NAMES: Readonly<Record<DormerPart, string>> = {
  front: 'čelo vikýře',
  cheekA: 'levá bočnice',
  cheekB: 'pravá bočnice',
  roof: 'střecha vikýře',
  hole: 'otvor v hlavní střeše',
};
