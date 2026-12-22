// Líc desky, na který je šablona nakreslená (horní podstava dílu výřez, jinak počátek kusu). Výchozí osazení
// z něj vychází, aby předmět bez volby vypadal přesně podle šablony.
import type { ItemCut, ItemShape } from '../types.ts';

export const topOf = (c: ItemCut) => c.z + c.dz;

export const drawnFace = (s: ItemShape) => Math.max(0, ...(s.cuts ?? []).map(topOf));
