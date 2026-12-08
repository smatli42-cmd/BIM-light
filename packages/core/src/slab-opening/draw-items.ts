// Položky kresby otvoru v desce (návrh nastavení zobrazení 2.2, 2.6).
import { ALWAYS, type DrawItem } from '../style/items/types.ts';

export const SLAB_OPENING_ITEMS = [
  {
    key: 'slabOpening.outline',
    kind: 'slabOpening',
    group: 'Desky',
    label: 'Otvor v desce',
    description: 'Půdorys: obrys a kříž otvoru v desce pod rovinou řezu nebo v ní.',
    views: ['plan'],
    line: 'projection',
    defaults: ALWAYS,
  },
  {
    key: 'slabOpening.above',
    kind: 'slabOpening',
    group: 'Desky',
    label: 'Otvor v desce nad rovinou řezu',
    description: 'Půdorys: obrys a kříž otvoru, který je jen v deskách nad rovinou řezu (otvor ve stropě).',
    views: ['plan'],
    line: 'above',
    defaults: ALWAYS,
  },
] as const satisfies readonly DrawItem[];
