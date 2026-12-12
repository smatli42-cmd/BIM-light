// Knihovna materiálů – beton a potěry.
import { lib, type LibraryMaterial } from './make.ts';

export const BETON: readonly LibraryMaterial[] = [
  lib(
    'paving-concrete',
    'Dlažba betonová 600 × 600',
    'Beton a potěry',
    'hatch.beton-prosty',
    '#b9b6ae',
    [1.3, 2200, 1020, 70],
    {
      appearanceId: 'povrch.dlazba-betonova',
    },
  ),
  lib(
    'reinforced-concrete',
    'Železobeton',
    'Beton a potěry',
    'hatch.beton-vyztuzeny',
    '#8c8c8c',
    [1.58, 2400, 1020, 29],
    { appearanceId: 'povrch.zelezobeton', joinLevelId: 'join-rc' },
  ),
  lib('concrete', 'Beton prostý', 'Beton a potěry', 'hatch.beton-prosty', '#a3a3a3', [1.3, 2200, 1020, 23], {
    appearanceId: 'povrch.beton-prosty',
  }),
  lib('anhydrite', 'Anhydrit', 'Beton a potěry', 'hatch.anhydrit', '#c9c2a8', [1.2, 2100, 1000, 20], {
    appearanceId: 'povrch.anhydrit',
    joinLevelId: 'join-screed',
  }),
  lib(
    'cement-screed',
    'Cementový potěr',
    'Beton a potěry',
    'hatch.beton-prosty',
    '#b4b0a6',
    [1.16, 2000, 840, 19],
    { appearanceId: 'povrch.cementovy-poter' },
  ),
];
