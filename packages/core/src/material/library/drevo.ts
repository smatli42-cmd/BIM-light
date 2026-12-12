// Knihovna materiálů – dřevo a desky na bázi dřeva.
import { lib, type LibraryMaterial } from './make.ts';

export const DREVO: readonly LibraryMaterial[] = [
  lib('wood', 'Dřevo', 'Dřevo', 'hatch.drevo', '#a8783f', [0.18, 400, 2510, 157], {
    appearanceId: 'povrch.drevo',
  }),
  lib('osb', 'Deska OSB', 'Dřevo', 'hatch.drevo', '#c9a46b', [0.13, 650, 1700, 50], {
    appearanceId: 'povrch.osb',
  }),
  // Nábytek na míru (N1): laminovaná dřevotřísková deska – bílá a dřevodekor (vymyšlené obecné druhy).
  lib('ltd-white', 'LTD bílá', 'Dřevo', 'hatch.drevo', '#ece9e2', [0.14, 650, 1700, 50], {
    appearanceId: 'povrch.ltd-bila',
  }),
  lib('ltd-oak', 'LTD dub dekor', 'Dřevo', 'hatch.drevo', '#c49a6c', [0.14, 650, 1700, 50], {
    appearanceId: 'povrch.ltd-dub',
  }),
  // Paleta dekorů editoru skříně (E3): zjednodušeně jedna barva na dekor.
  lib('ltd-grey', 'LTD šedá', 'Dřevo', 'hatch.drevo', '#a7a9ab', [0.14, 650, 1700, 50], {
    appearanceId: 'povrch.ltd-seda',
  }),
  lib('ltd-anthracite', 'LTD antracit', 'Dřevo', 'hatch.drevo', '#45484c', [0.14, 650, 1700, 50], {
    appearanceId: 'povrch.ltd-antracit',
  }),
  lib('ltd-black', 'LTD černá', 'Dřevo', 'hatch.drevo', '#222325', [0.14, 650, 1700, 50], {
    appearanceId: 'povrch.ltd-cerna',
  }),
  lib('ltd-beech', 'LTD buk dekor', 'Dřevo', 'hatch.drevo', '#dcb88e', [0.14, 650, 1700, 50], {
    appearanceId: 'povrch.ltd-buk',
  }),
  lib('ltd-walnut', 'LTD ořech dekor', 'Dřevo', 'hatch.drevo', '#7b5538', [0.14, 650, 1700, 50], {
    appearanceId: 'povrch.ltd-orech',
  }),
  // Povrchová šrafa (navrh-povrchove-srafy 4.2): obklad a terasa – vzor prken v mm skutečnosti.
  lib('cladding-wood', 'Obklad dřevěný fasádní', 'Dřevo', 'hatch.drevo', '#b48a55', [0.18, 450, 2510, 157], {
    appearanceId: 'povrch.modrin-prkna-svisle',
  }),
  lib('decking', 'Terasová prkna', 'Dřevo', 'hatch.drevo', '#9c6b3c', [0.18, 650, 2510, 157], {
    appearanceId: 'povrch.terasa-modrin',
  }),
];
