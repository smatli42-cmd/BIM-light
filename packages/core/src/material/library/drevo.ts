// Knihovna materiálů – dřevo a desky na bázi dřeva.
import { lib, type LibraryMaterial } from './make.ts';

export const DREVO: readonly LibraryMaterial[] = [
  lib('wood', 'Dřevo', 'Dřevo', 'hatch.drevo', '#a8783f', [0.18, 400, 2510, 157]),
  lib('osb', 'Deska OSB', 'Dřevo', 'hatch.drevo', '#c9a46b', [0.13, 650, 1700, 50]),
  // Nábytek na míru (N1): laminovaná dřevotřísková deska – bílá a dřevodekor (vymyšlené obecné druhy).
  lib('ltd-white', 'LTD bílá', 'Dřevo', 'hatch.drevo', '#ece9e2', [0.14, 650, 1700, 50]),
  lib('ltd-oak', 'LTD dub dekor', 'Dřevo', 'hatch.drevo', '#c49a6c', [0.14, 650, 1700, 50]),
];
