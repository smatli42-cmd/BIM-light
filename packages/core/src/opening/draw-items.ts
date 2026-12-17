// Položky kresby otvoru mimo rovinu řezu (návrh nastavení zobrazení 2.2; plán stěn Z4, rozhodnutí U1).
import { ALWAYS, type DrawItem } from '../style/items/types.ts';

export const OPENING_ITEMS = [
  {
    key: 'opening.above',
    kind: 'opening',
    group: 'Okna',
    label: 'Otvor nad rovinou řezu',
    description: 'Půdorys: obrys okna, dveří nebo otvoru, který leží celý nad rovinou řezu.',
    views: ['plan'],
    alsoIn: ['Dveře'],
    line: 'above',
    defaults: ALWAYS,
  },
  {
    key: 'opening.below',
    kind: 'opening',
    group: 'Okna',
    label: 'Otvor pod rovinou řezu',
    description: 'Půdorys: obrys otvoru, který leží celý pod rovinou řezu (zakrytá hrana).',
    views: ['plan'],
    alsoIn: ['Dveře'],
    line: 'hidden',
    defaults: ALWAYS,
  },
] as const satisfies readonly DrawItem[];
