// Knihovna materiálů – zdivo. Nový materiál = nový řádek (klíč jedinečný v celé knihovně).
import { lib, type LibraryMaterial } from './make.ts';

export const ZDIVO: readonly LibraryMaterial[] = [
  lib('brick-cladding', 'Cihelný obklad', 'Zdivo', 'hatch.zdivo', '#a65a3f', [0.86, 1800, 900, 8.5], {
    surfaceHatchId: 'hatch.cihelny-obklad',
  }),
  lib('masonry-ceramic', 'Zdivo keramické', 'Zdivo', 'hatch.zdivo', '#b5694a', [0.45, 1400, 960, 8]),
  lib('brick-solid', 'Cihly plné', 'Zdivo', 'hatch.zdivo-mrizka', '#a4553a', [0.86, 1800, 900, 8.5]),
  lib(
    'masonry-existing',
    'Stávající zdivo (neurčeno)',
    'Zdivo',
    'hatch.zdivo',
    '#8f7f72',
    [0.86, 1800, 900, 8.5],
  ),
  lib('aerated-concrete', 'Pórobeton', 'Zdivo', 'hatch.zdivo', '#e3e0d8', [0.15, 500, 1000, 8]),
  lib('sand-lime', 'Zdivo vápenopískové', 'Zdivo', 'hatch.zdivo-mrizka', '#dcd8cc', [0.97, 1800, 1000, 15]),
];
