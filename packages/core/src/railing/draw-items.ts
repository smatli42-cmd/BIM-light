// Položky kresby zábradlí v půdorysu (návrh nastavení zobrazení 2.2, 2.6). Madlo a sloupky doplní NZ5.
import { ALWAYS, type DrawItem } from '../style/items/types.ts';

export const RAILING_ITEMS = [
  {
    key: 'railing.above',
    kind: 'railing',
    group: 'Schodiště a zábradlí',
    label: 'Zábradlí nad rovinou řezu',
    description: 'Půdorys: madlo zábradlí na rameni nad zlomem (nad rovinou řezu).',
    views: ['plan'],
    line: 'above',
    defaults: ALWAYS,
  },
] as const satisfies readonly DrawItem[];
