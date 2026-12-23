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
  // Dekor černý dub (fronta-nalezu-2 PK2-6).
  lib('ltd-oak-black', 'LTD dub černý dekor', 'Dřevo', 'hatch.drevo', '#2f2a26', [0.14, 650, 1700, 50], {
    appearanceId: 'povrch.ltd-dub-cerny',
  }),
  // Ohýbané desky a podklad lamel (atyp A3d, průzkum navrh-atyp-a3d 1.2–1.3; obecné druhy, orientační hodnoty).
  lib('bending-ply', 'Ohýbaná překližka', 'Dřevo', 'hatch.drevo', '#d6b98c', [0.13, 450, 1600, 70], {
    appearanceId: 'povrch.ohybana-preklizka',
  }),
  lib('flex-mdf', 'Flexi MDF', 'Dřevo', 'hatch.drevo', '#b89c7a', [0.12, 700, 1700, 20], {
    appearanceId: 'povrch.flexi-mdf',
  }),
  // Styly čel (atyp A3c): masiv na vlysy a dýhovaná MDF na výplň (obecné druhy, orientační hodnoty).
  lib('oak-solid', 'Dub masiv', 'Dřevo', 'hatch.drevo', '#c49a6c', [0.18, 700, 2400, 50], {
    appearanceId: 'povrch.ltd-dub',
  }),
  lib('mdf-oak', 'MDF dýha dub', 'Dřevo', 'hatch.drevo', '#c49a6c', [0.12, 750, 1700, 20], {
    appearanceId: 'povrch.ltd-dub',
  }),
  lib(
    'felt-black',
    'Filc akustický černý',
    'Ostatní',
    'hatch.tepelna-izolace',
    '#26272a',
    [0.04, 200, 1300, 5],
    {
      appearanceId: 'povrch.filc-cerny',
    },
  ),
  // Čalounění (A5c): pěna sedáku a opěráku; potah se vypisuje v m² (výpis nábytku).
  lib('foam-pu', 'Pěna PUR čalounická', 'Ostatní', 'hatch.tepelna-izolace', '#e9dfb8', [0.04, 35, 1400, 5], {
    appearanceId: 'povrch.pena-pur',
  }),
  // Podklad a potahy čalounění desek (STAV-calouneni; obecné druhy, orientační hodnoty).
  lib('plywood', 'Překližka', 'Dřevo', 'hatch.drevo', '#cfae7b', [0.13, 500, 1600, 70], {
    appearanceId: 'povrch.preklizka-podklad',
  }),
  lib('fabric', 'Látka potahová', 'Ostatní', 'hatch.bez-srafy', '#7d8a86', [0.06, 400, 1400, 5], {
    appearanceId: 'povrch.latka-potahova',
  }),
  lib('leather', 'Kůže potahová', 'Ostatní', 'hatch.bez-srafy', '#7a4a30', [0.16, 900, 1500, 50], {
    appearanceId: 'povrch.kuze-potahova',
  }),
  // Povrchová šrafa (navrh-povrchove-srafy 4.2): obklad a terasa – vzor prken v mm skutečnosti.
  lib('cladding-wood', 'Obklad dřevěný fasádní', 'Dřevo', 'hatch.drevo', '#b48a55', [0.18, 450, 2510, 157], {
    appearanceId: 'povrch.modrin-prkna-svisle',
  }),
  lib('decking', 'Terasová prkna', 'Dřevo', 'hatch.drevo', '#9c6b3c', [0.18, 650, 2510, 157], {
    appearanceId: 'povrch.terasa-modrin',
  }),
];
