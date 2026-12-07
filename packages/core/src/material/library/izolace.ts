// Knihovna materiálů – tepelné izolace a fólie.
import { lib, type LibraryMaterial } from './make.ts';

export const IZOLACE: readonly LibraryMaterial[] = [
  lib('mineral-wool', 'Minerální vata', 'Izolace', 'hatch.tepelna-izolace', '#d9c24a', [0.039, 50, 800, 1]),
  lib(
    'insulation-eps',
    'Tepelná izolace EPS',
    'Izolace',
    'hatch.tepelna-izolace',
    '#e8e3b0',
    [0.039, 20, 1270, 40],
  ),
  lib(
    'insulation-xps',
    'Tepelná izolace XPS',
    'Izolace',
    'hatch.tepelna-izolace',
    '#b9d6e8',
    [0.034, 30, 2060, 100],
  ),
  lib(
    'wood-fibre',
    'Dřevovláknitá izolace',
    'Izolace',
    'hatch.tepelna-izolace',
    '#b99868',
    [0.042, 160, 2100, 5],
  ),
  lib(
    'bitumen-membrane',
    'Hydroizolace asfaltová',
    'Izolace',
    'hatch.izolace-voda',
    '#3b3b3b',
    [0.21, 1100, 1460, 30000],
    {
      joinLevelId: 'join-membrane',
    },
  ),
];
