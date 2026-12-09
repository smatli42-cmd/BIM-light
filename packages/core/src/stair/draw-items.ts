// Položky kresby schodiště v půdorysu (návrh nastavení zobrazení 2.2, 2.6): čáry pod rovinou řezu, nad ní,
// zakryté a sloupky; všechny z významů čar „Schodiště a zábradlí…“ (tenké, pokyn uživatele 2026-12-09).
// Samostatné stupně, zlom, výstupní čáru, popis a čísla doplní etapa NZ5.
import { ALWAYS, FROM, type DrawItem } from '../style/items/types.ts';

export const STAIR_ITEMS = [
  {
    key: 'stair.lines',
    kind: 'stair',
    group: 'Schodiště a zábradlí',
    label: 'Schodiště pod rovinou řezu',
    description: 'Půdorys: stupně, obrys, konstrukce, zlom a výstupní čára (i celé schodiště v podlaží nad).',
    views: ['plan'],
    line: 'stairs',
    defaults: ALWAYS,
  },
  {
    key: 'stair.above',
    kind: 'stair',
    group: 'Schodiště a zábradlí',
    label: 'Schodiště nad rovinou řezu',
    description: 'Půdorys: stupně, obrys a konstrukce ramene nad zlomem (nad rovinou řezu).',
    views: ['plan'],
    line: 'stairsAbove',
    defaults: ALWAYS,
  },
  {
    key: 'stair.hidden',
    kind: 'stair',
    group: 'Schodiště a zábradlí',
    label: 'Zakrytá konstrukce schodiště',
    description: 'Půdorys: schodnice a nosníky zakryté stupni (při hrubé podrobnosti se nekreslí).',
    views: ['plan'],
    line: 'stairsHidden',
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
    line: 'stairsHidden',
    defaults: FROM.medium,
  },
  {
    key: 'stair.supportAbove',
    kind: 'stair',
    group: 'Schodiště a zábradlí',
    label: 'Sloupky nad rovinou řezu',
    description: 'Půdorys: sloupek pod podestou, který začíná nad rovinou řezu (od střední podrobnosti).',
    views: ['plan'],
    line: 'stairsAbove',
    defaults: FROM.medium,
  },
  {
    key: 'stair.supportCut',
    kind: 'stair',
    group: 'Schodiště a zábradlí',
    label: 'Sloupek proříznutý rovinou řezu',
    description: 'Půdorys: obrys sloupku pod podestou v rovině řezu (výplň a šrafa podle podrobnosti).',
    views: ['plan'],
    line: 'stairs',
    defaults: ALWAYS,
  },
] as const satisfies readonly DrawItem[];
