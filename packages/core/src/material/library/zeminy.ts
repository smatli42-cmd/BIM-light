// Knihovna materiálů – zeminy, sypaniny a kámen.
import { lib, type LibraryMaterial } from './make.ts';

export const ZEMINY: readonly LibraryMaterial[] = [
  lib('gravel', 'Štěrk', 'Zemina a sypaniny', 'hatch.sterk', '#9c9483', [0.65, 1650, 800, 1], {
    appearanceId: 'povrch.sterk-zasyp',
  }),
  lib('soil', 'Zemina', 'Zemina a sypaniny', 'hatch.teren', '#7a6045', [1.5, 1800, 1670, 50], {
    appearanceId: 'povrch.zemina',
  }),
  lib(
    'substrate',
    'Substrát vegetační',
    'Zemina a sypaniny',
    'hatch.teren',
    '#5f6b3a',
    [0.7, 1100, 1500, 20],
    {
      appearanceId: 'povrch.substrat',
    },
  ),
  lib('pebble', 'Kačírek 16/32', 'Zemina a sypaniny', 'hatch.sterk', '#bdb5a5', [0.65, 1600, 800, 1], {
    appearanceId: 'povrch.kacirek',
  }),
  lib('stone', 'Kámen přírodní', 'Ostatní', 'hatch.kamen', '#9a948a', [2.3, 2600, 1000, 40], {
    appearanceId: 'povrch.kamen-prirodni',
  }),
];
