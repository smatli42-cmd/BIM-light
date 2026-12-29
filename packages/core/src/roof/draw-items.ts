// Položky kresby střechy (návrh nastavení zobrazení 2.2, 2.6): šablona vrstvených konstrukcí (vrstvy, šrafa
// a skladba v řezu, layered/items.ts) a hrany střechy v půdorysu.
import { layeredItems } from '../layered/items.ts';
import { ALWAYS, type DrawItem } from '../style/items/types.ts';

export const ROOF_ITEMS = [
  ...layeredItems('roof', { group: 'Střechy', of: 'střechy', views: ['section'] }),
  {
    key: 'roof.below',
    kind: 'roof',
    group: 'Střechy',
    label: 'Hrany střechy pod rovinou řezu',
    description: 'Půdorys: okap, hřeben, nároží, úžlabí a obrys otvoru ve střeše pod rovinou řezu.',
    views: ['plan'],
    line: 'projection',
    defaults: ALWAYS,
  },
  {
    key: 'roof.above',
    kind: 'roof',
    group: 'Střechy',
    label: 'Hrany střechy nad rovinou řezu',
    description: 'Půdorys: okap, hřeben, nároží, úžlabí a obrys otvoru ve střeše nad rovinou řezu.',
    views: ['plan'],
    line: 'above',
    defaults: ALWAYS,
  },
  {
    key: 'roof.surfacePattern',
    kind: 'roof',
    group: 'Střechy',
    label: 'Povrchová šrafa krytiny',
    description:
      'Pohled, řez a půdorys: vzor krytiny (tašky, falcovaný plech) ve skutečných rozměrech na rovinách ' +
      'střechy; v půdorysu jen pod rovinou řezu.',
    views: ['plan', 'section', 'elevation'],
    line: 'layer',
    colorFrom: 'barva povrchu',
    defaults: ALWAYS,
    alsoIn: ['Šrafy'],
  },
] as const satisfies readonly DrawItem[];
