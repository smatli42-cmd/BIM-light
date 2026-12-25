// Ikony terénu (schválená maketa docs/maketa-teren.md): kopec s body a poloha na mapě; situace
// (docs/navrh-situace.md): pozemek s domem a úchop řádku.
import type { IconGroup } from './catalog.ts';

export const TERRAIN_ICONS = {
  terrain: ['M2.5 19c3-1 4-9 8-9s4 5 6 5 3-2 5-2', 'M2.5 19h19', 'M7 5h.01', 'M12 5h.01', 'M17 5h.01'],
  contours: ['M3 17c3-8 7-10 10-9s6 0 8-3', 'M3 21c5-7 8-8 11-7s5 0 7-2'],
  'terrain-edge': ['M3 15c3 0 3-6 6-6s3 6 6 6 3-6 6-6'],
  'map-pin': ['M12 21c4-5 6-8 6-11a6 6 0 0 0-12 0c0 3 2 6 6 11z', 'c:12,10,2'],
  site: ['M4 5l16-1v16H4z', 'M8 10h6v5H8z'],
  grip: ['M9 6h.01', 'M15 6h.01', 'M9 12h.01', 'M15 12h.01', 'M9 18h.01', 'M15 18h.01'],
} as const;

export const TERRAIN_ICON_CATALOG: Record<keyof typeof TERRAIN_ICONS, readonly [IconGroup, string]> = {
  terrain: ['prvky', 'Paleta C – Terén; info box terénu'],
  contours: ['panely', 'Info box terénu – skupina Vrstevnice'],
  'terrain-edge': ['panely', 'Terénní hrany – průvodce zaměřením a info box terénu'],
  'map-pin': ['panely', 'Info box terénu – skupina Poloha'],
  site: ['panely', 'Pohled Situace – záložka, Obsah a info box'],
  grip: ['panely', 'Seznam podkladů situace – pořadí tažením'],
};
