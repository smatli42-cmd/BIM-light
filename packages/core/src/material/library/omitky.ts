// Knihovna materiálů – omítky a sádrokarton.
import { lib, type LibraryMaterial } from './make.ts';

export const OMITKY: readonly LibraryMaterial[] = [
  lib('plaster', 'Omítka', 'Omítky', 'hatch.omitky', '#d8cfc0', [0.88, 2000, 840, 19], {
    appearanceId: 'povrch.omitka',
  }),
  lib('plasterboard', 'Sádrokarton', 'Ostatní', 'hatch.sadrokarton', '#cfcfc8', [0.22, 750, 1060, 9], {
    appearanceId: 'povrch.sadrokarton',
    joinLevelId: 'join-boards',
  }),
  // Kazeta podhledu PO5 (návrh podhledů, kap. 3).
  lib('mineral-tile', 'Minerální kazeta', 'Ostatní', 'hatch.sadrokarton', '#efeee8', [0.06, 300, 840, 5], {
    appearanceId: 'povrch.kazety-600',
  }),
  lib('lime-plaster', 'Omítka vápenná', 'Omítky', 'hatch.omitky', '#e6dfd0', [0.7, 1600, 840, 6], {
    appearanceId: 'povrch.omitka-vapenna',
  }),
];
