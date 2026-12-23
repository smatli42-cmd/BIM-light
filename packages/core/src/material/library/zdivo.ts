// Knihovna materiálů – zdivo. Nový materiál = nový řádek (klíč jedinečný v celé knihovně).
import { lib, type LibraryMaterial } from './make.ts';

export const ZDIVO: readonly LibraryMaterial[] = [
  lib('brick-cladding', 'Cihelný obklad', 'Zdivo', 'hatch.zdivo', '#a65a3f', [0.86, 1800, 900, 8.5], {
    appearanceId: 'povrch.cihla-cervena',
  }),
  lib('masonry-ceramic', 'Zdivo keramické', 'Zdivo', 'hatch.zdivo', '#b5694a', [0.45, 1400, 960, 8], {
    appearanceId: 'povrch.zdivo-keramicke',
  }),
  lib('brick-solid', 'Cihly plné', 'Zdivo', 'hatch.zdivo-mrizka', '#a4553a', [0.86, 1800, 900, 8.5], {
    appearanceId: 'povrch.cihly-plne',
  }),
  lib(
    'masonry-existing',
    'Stávající zdivo (neurčeno)',
    'Zdivo',
    'hatch.zdivo',
    '#8f7f72',
    [0.86, 1800, 900, 8.5],
    { appearanceId: 'povrch.zdivo-stavajici' },
  ),
  lib('aerated-concrete', 'Pórobeton', 'Zdivo', 'hatch.zdivo', '#e3e0d8', [0.15, 500, 1000, 8], {
    appearanceId: 'povrch.porobeton',
  }),
  lib('lost-formwork', 'Ztracené bednění', 'Zdivo', 'hatch.zdivo', '#b4b8be', [1.4, 2200, 1020, 23], {
    appearanceId: 'povrch.beton-hladky',
  }),
  lib('sand-lime', 'Zdivo vápenopískové', 'Zdivo', 'hatch.zdivo-mrizka', '#dcd8cc', [0.97, 1800, 1000, 15], {
    appearanceId: 'povrch.zdivo-vapenopiskove',
  }),
];
