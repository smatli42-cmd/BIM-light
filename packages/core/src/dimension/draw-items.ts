// Položky kresby kót oken a dveří (ČSN 01 3420, dimension/opening-text.ts): dřívější „podprvky kresby“
// (vidět / skrýt, rychlá volba v panelu Vrstvy). Kótovací čáru, zakončení a číslo mají line-items.ts.
import { DIMENSION_LINE_ITEMS } from './line-items.ts';
import type { DrawItem, ItemDetail, ItemValue } from '../style/items/types.ts';

const part = (study: boolean, project: boolean): Readonly<Record<ItemDetail, ItemValue>> => ({
  coarse: { visible: study },
  medium: { visible: project },
  fine: { visible: project },
});

export const DIMENSION_ITEMS = [
  ...DIMENSION_LINE_ITEMS,
  {
    key: 'dimension.openingHeight',
    kind: 'dimension',
    group: 'Kóty oken a dveří',
    label: 'Výška otvoru pod kótovací čarou',
    description: 'Půdorys: kóta šířky okna má pod kótovací čarou výšku otvoru (nad čarou šířka).',
    views: ['plan'],
    defaults: part(true, true),
    quick: true,
  },
  {
    key: 'dimension.openingSill',
    kind: 'dimension',
    group: 'Kóty oken a dveří',
    label: 'Parapet v závorce u kóty',
    description: 'Půdorys: za výškou otvoru v závorce výška parapetu od podlahy podlaží – „1 980 (850)“.',
    views: ['plan'],
    defaults: part(false, true),
    quick: true,
  },
  {
    key: 'dimension.openingLevels',
    kind: 'dimension',
    group: 'Kóty oken a dveří',
    label: 'Výškové kóty parapetu a nadpraží',
    description: 'Řez a pohled: výškové kóty parapetu a nadpraží oken a dveří (levelDim.openings).',
    views: ['section', 'elevation'],
    defaults: part(false, true),
    quick: true,
  },
] as const satisfies readonly DrawItem[];
