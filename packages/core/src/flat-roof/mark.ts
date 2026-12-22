// Velikost značky vpusti v půdorysu: skutečná světlost, na malém měřítku nejméně čitelný kroužek na papíře.
import type { Model } from '../model/types.ts';
import { drainDiameter } from './check.ts';
import type { Drain } from './types.ts';

/** Poloměr v mm modelu; `textMm` = výška popisu na papíře. */
export const drainMarkRadius = (
  m: Model,
  d: Drain,
  scale: number,
  textMm = m.display.paperSizes.labelText,
): number => Math.max(drainDiameter(m, d) / 2, textMm * scale * 0.6);
