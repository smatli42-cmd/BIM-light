// Šablony předmětů etapy P1 (návrh volného nábytku 4.3): židle, stůl, pohovka rovná, postel.
import type { ItemTemplateId } from '../types.ts';
import { BED } from './bed.ts';
import { CHAIR } from './chair.ts';
import { SOFA } from './sofa.ts';
import type { ItemTemplate } from './spec.ts';
import { TABLE } from './table.ts';

export const TEMPLATES: Readonly<Record<ItemTemplateId, ItemTemplate>> = {
  chair: CHAIR,
  table: TABLE,
  sofa: SOFA,
  bed: BED,
};

export const templateOf = (id: ItemTemplateId): ItemTemplate => TEMPLATES[id];
export * from './spec.ts';
