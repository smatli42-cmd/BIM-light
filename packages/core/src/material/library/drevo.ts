// Knihovna materiálů – dřevo a desky na bázi dřeva.
import { lib, type LibraryMaterial } from './make.ts';

export const DREVO: readonly LibraryMaterial[] = [
  lib('wood', 'Dřevo', 'Dřevo', 'hatch.drevo', '#a8783f', [0.18, 400, 2510, 157]),
  lib('osb', 'Deska OSB', 'Dřevo', 'hatch.drevo', '#c9a46b', [0.13, 650, 1700, 50]),
];
