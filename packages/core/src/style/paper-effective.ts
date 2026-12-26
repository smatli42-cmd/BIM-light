// Platné velikosti na papíře projektu: volitelná hodnota, kterou projekt nemá, se ukáže tak, jak ji bere kresba.
import { DEFAULT_ELECTRO_TEXT, DEFAULT_SYMBOL_SIZE } from '../electro/types.ts';
import type { PaperSizes } from './paper-sizes.ts';
import { LEGEND_PAPER } from './presets/defaults.ts';

export const effectivePaperSizes = (p: PaperSizes): Required<PaperSizes> => ({
  levelMark: p.labelText,
  levelText: p.labelText,
  electroSymbol: DEFAULT_SYMBOL_SIZE,
  electroText: DEFAULT_ELECTRO_TEXT,
  tileOriginMark: 4,
  ...LEGEND_PAPER,
  ...p,
});
