// Ikony seznamů Obsahu (navrh-obsah, maketa kresby.js): výběr víc řádků, dělit a filtrovat, kde je otevřený
// pohled, pohled na výkresu a bez výkresu. Sbalit, rozbalit, plus a ⋯ jsou z Lucide (paths-lucide.ts).
import type { IconGroup } from './catalog.ts';

export const CONTENTS_ICONS = {
  'select-rows': ['r:3,3,18,18,2', 'm8 12 3 3 5-6'],
  'row-check': ['r:3,3,18,18,2'],
  'row-mixed': ['r:3,3,18,18,2', 'M8 12h8'],
  filter: [
    'M3 6h9',
    'M18 6h3',
    'c:15,6,2.5',
    'M3 12h2',
    'M11 12h10',
    'c:8,12,2.5',
    'M3 18h9',
    'M18 18h3',
    'c:15,18,2.5',
  ],
  locate: ['c:12,12,7', 'c:12,12,2', 'M12 2v3', 'M12 19v3', 'M2 12h3', 'M19 12h3'],
  // Vnitřní čtverec je z obrysů, plné plochy sada ikon nemá.
  'sheet-on': ['r:4,4,16,16,2', 'r:9,9,6,6,0.5', 'r:11,11,2,2,0'],
  'sheet-off': ['r:4,4,16,16,2'],
} as const;

export const CONTENTS_ICON_CATALOG: Record<keyof typeof CONTENTS_ICONS, readonly [IconGroup, string]> = {
  'select-rows': ['panely', 'Obsah › Pohledy – Vybrat víc řádků, vybraný řádek'],
  'row-check': ['panely', 'Obsah › Pohledy – nevybraný řádek'],
  'row-mixed': ['panely', 'Obsah › Pohledy – ve skupině je vybraná část řádků'],
  filter: ['panely', 'Obsah › Pohledy – dělit a filtrovat'],
  locate: ['panely', 'Obsah – ukázat otevřený pohled v seznamu'],
  'sheet-on': ['panely', 'Obsah › Pohledy – pohled je na výkresu'],
  'sheet-off': ['panely', 'Obsah › Pohledy – pohled bez výkresu'],
};
