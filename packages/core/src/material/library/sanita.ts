// Knihovna materiálů – zařizovací předměty (navrh-3d-tvary T5): keramika, bílý plast a chrom, v řezu bez šrafy.
import { lib, type LibraryMaterial } from './make.ts';

const PLAIN = 'hatch.bez-srafy';

export const SANITA: readonly LibraryMaterial[] = [
  lib('sanitary-ceramic', 'Sanitární keramika', 'Ostatní', PLAIN, '#f6f6f3', [1.3, 2300, 840, null], {
    appearanceId: 'povrch.sanitarni-keramika',
  }),
  lib('sanitary-acrylic', 'Sanitární plast bílý', 'Ostatní', PLAIN, '#fbfbf9', [0.2, 1190, 1470, null], {
    appearanceId: 'povrch.sanitarni-plast',
  }),
  lib('chrome', 'Chrom lesklý', 'Kov', PLAIN, '#b4bac0', [50, 7850, 440, null], {
    appearanceId: 'povrch.chrom',
  }),
];
