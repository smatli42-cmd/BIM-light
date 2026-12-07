// Knihovna materiálů – kovy a sklo (μ neurčeno: parotěsné).
import { lib, type LibraryMaterial } from './make.ts';

export const KOVY_SKLO: readonly LibraryMaterial[] = [
  lib('steel', 'Ocel', 'Kov', 'hatch.kovy', '#6f7c87', [50, 7850, 440, null]),
  lib('aluminium', 'Hliník', 'Kov', 'hatch.kovy', '#a7adb3', [160, 2700, 880, null]),
  lib('glass', 'Sklo', 'Sklo', 'hatch.sklo', '#9cc7d6', [1, 2500, 750, null], { transparent3D: true }),
];
