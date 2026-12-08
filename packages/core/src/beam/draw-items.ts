// Položky kresby trámu a krovu (návrh nastavení zobrazení 2.2, 2.6). Obrys pod řezem, průřez a šrafu doplní
// NZ4; značka a popis prvku krovu jsou dřívější „podprvky kresby“ (rychlá volba v panelu Vrstvy).
import { ALWAYS, FROM, NEVER, type DrawItem } from '../style/items/types.ts';

export const BEAM_ITEMS = [
  {
    key: 'beam.above',
    kind: 'beam',
    group: 'Krov',
    label: 'Trám nad rovinou řezu',
    description: 'Půdorys: obrys části trámu nad rovinou řezu.',
    views: ['plan'],
    line: 'above',
    defaults: ALWAYS,
  },
  {
    key: 'beam.axis',
    kind: 'beam',
    group: 'Krov',
    label: 'Osa trámu',
    description: 'Půdorys: osa prvku; tovární hodnota jen při jemné podrobnosti.',
    views: ['plan'],
    line: 'axis',
    defaults: FROM.fine,
  },
  {
    key: 'beam.tag',
    kind: 'beam',
    group: 'Krov',
    label: 'Značka prvku krovu (číslo pozice)',
    description:
      'Půdorys a řez: kroužek s číslem pozice prvku krovu (stejné číslo jako v Kusovníku krovu); u sloupku ' +
      'v půdorysu vedle s odkazovou čarou. Zapíná ho výkres Půdorys krovu (roofFrame.drawings).',
    views: ['plan', 'section'],
    defaults: NEVER,
    quick: true,
  },
  {
    key: 'beam.label',
    kind: 'beam',
    group: 'Krov',
    label: 'Popis prvku krovu (název a průřez)',
    description: 'Půdorys a řez: podél prvku název a průřez, např. „krokev 100/160“.',
    views: ['plan', 'section'],
    defaults: NEVER,
    quick: true,
  },
] as const satisfies readonly DrawItem[];
