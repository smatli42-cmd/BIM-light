// Položky kresby schodiště v půdorysu (návrh nastavení zobrazení 2.2, 2.6). NZ1: čáry nad rovinou řezu
// a zakryté čáry; stupně, zlom, výstupní čáru, popis a čísla doplní etapa NZ5.
import { ALWAYS, FROM, type DrawItem } from '../style/items/types.ts';

export const STAIR_ITEMS = [
  {
    key: 'stair.above',
    kind: 'stair',
    group: 'Schodiště a zábradlí',
    label: 'Schodiště nad rovinou řezu',
    description: 'Půdorys: stupně, obrys a konstrukce ramene nad zlomem (nad rovinou řezu).',
    views: ['plan'],
    line: 'above',
    defaults: ALWAYS,
  },
  {
    key: 'stair.hidden',
    kind: 'stair',
    group: 'Schodiště a zábradlí',
    label: 'Zakrytá konstrukce schodiště',
    description: 'Půdorys: schodnice a nosníky zakryté stupni (při hrubé podrobnosti se nekreslí).',
    views: ['plan'],
    line: 'hidden',
    defaults: ALWAYS,
  },
  {
    key: 'stair.supportHidden',
    kind: 'stair',
    group: 'Schodiště a zábradlí',
    label: 'Sloupky a patky pod schodištěm',
    description:
      'Půdorys: sloupek pod podestou a patky pod rovinou řezu, zakryté schodištěm (od střední podrobnosti).',
    views: ['plan'],
    line: 'hidden',
    defaults: FROM.medium,
  },
  {
    key: 'stair.supportAbove',
    kind: 'stair',
    group: 'Schodiště a zábradlí',
    label: 'Sloupky nad rovinou řezu',
    description: 'Půdorys: sloupek pod podestou, který začíná nad rovinou řezu (od střední podrobnosti).',
    views: ['plan'],
    line: 'above',
    defaults: FROM.medium,
  },
] as const satisfies readonly DrawItem[];
