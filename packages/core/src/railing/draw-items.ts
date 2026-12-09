// Položky kresby zábradlí v půdorysu (návrh nastavení zobrazení 2.2, 2.6). Madlo a sloupky doplní NZ5.
import { ALWAYS, type DrawItem } from '../style/items/types.ts';

export const RAILING_ITEMS = [
  {
    key: 'railing.lines',
    kind: 'railing',
    group: 'Schodiště a zábradlí',
    label: 'Zábradlí pod rovinou řezu',
    description: 'Půdorys: madlo a sloupky (i celé zábradlí v podlaží nad schodištěm).',
    views: ['plan'],
    line: 'stairs',
    defaults: ALWAYS,
  },
  {
    key: 'railing.above',
    kind: 'railing',
    group: 'Schodiště a zábradlí',
    label: 'Zábradlí nad rovinou řezu',
    description: 'Půdorys: madlo zábradlí na rameni nad zlomem (nad rovinou řezu).',
    views: ['plan'],
    line: 'stairsAbove',
    defaults: ALWAYS,
  },
] as const satisfies readonly DrawItem[];
