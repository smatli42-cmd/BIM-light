// Šablony předmětů etap P1 a P2 (návrh volného nábytku 4.3).
import type { ItemTemplateId } from '../types.ts';
import { ARMCHAIR } from './armchair.ts';
import { BED } from './bed.ts';
import { DRESSER, NIGHTSTAND, TV_STAND } from './casegoods.ts';
import { CHAIR } from './chair.ts';
import { CORNER_SOFA } from './corner-sofa.ts';
import { COFFEE_TABLE, DESK } from './low-tables.ts';
import { SOFA } from './sofa.ts';
import type { ItemTemplate } from './spec.ts';
import { SINK } from './sink.ts';
import { TABLE } from './table.ts';

export const TEMPLATES: Readonly<Record<ItemTemplateId, ItemTemplate>> = {
  chair: CHAIR,
  armchair: ARMCHAIR,
  sofa: SOFA,
  cornerSofa: CORNER_SOFA,
  table: TABLE,
  coffeeTable: COFFEE_TABLE,
  desk: DESK,
  bed: BED,
  nightstand: NIGHTSTAND,
  dresser: DRESSER,
  tvStand: TV_STAND,
  sink: SINK,
};

export const templateOf = (id: ItemTemplateId): ItemTemplate => TEMPLATES[id];
export * from './spec.ts';
