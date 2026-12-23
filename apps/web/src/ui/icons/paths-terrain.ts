// Ikony terénu (schválená maketa docs/maketa-teren.md): kopec s body a poloha na mapě.
import type { IconGroup } from './catalog.ts';

export const TERRAIN_ICONS = {
  terrain: ['M2.5 19c3-1 4-9 8-9s4 5 6 5 3-2 5-2', 'M2.5 19h19', 'M7 5h.01', 'M12 5h.01', 'M17 5h.01'],
  'map-pin': ['M12 21c4-5 6-8 6-11a6 6 0 0 0-12 0c0 3 2 6 6 11z', 'c:12,10,2'],
} as const;

export const TERRAIN_ICON_CATALOG: Record<keyof typeof TERRAIN_ICONS, readonly [IconGroup, string]> = {
  terrain: ['prvky', 'Paleta C – Terén; info box terénu'],
  'map-pin': ['panely', 'Info box terénu – skupina Poloha'],
};
