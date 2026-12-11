// Poloha textu na výkrese vůči čarám (připomínka k V2): kotva textu je svislý střed velkých písmen (vykreslení
// staví účaří na kotvu − výška / 2), dolní tahy písmen sahají ~0,3 výšky pod účaří. Text nad čarou proto
// dostane kotvu o odsazení + dolní tahy + půl výšky nad čarou; text pod horní čarou o odsazení + půl výšky.
import { textWidth } from '../drawing/text-width.ts';

/** Odsazení textu od čáry (mm papíru). */
export const TEXT_PAD = 0.6;
/** Dolní tahy písmen (p, y, j) jako podíl výšky velkého písmene. */
export const TEXT_DESCENT = 0.3;
/** Rezerva šířky pro širší písmo (Linux / jiné systémy) proti odhadu jádra. */
const WIDE_FONT = 1.25;

/** Svislá kotva textu výšky `h`, jehož spodek leží o odsazení nad čarou `lineY`. */
export const anchorAboveLine = (lineY: number, h: number) => lineY + TEXT_PAD + TEXT_DESCENT * h + h / 2;

/** Svislá kotva textu výšky `h`, jehož vršek leží o odsazení pod čarou `topY`. */
export const anchorBelowLine = (topY: number, h: number) => topY - TEXT_PAD - h / 2;

/** Výška textu zmenšená tak, aby se text vešel do šířky `width` i širším písmem. */
export function fitHeight(text: string, h: number, width: number): number {
  const w = textWidth(text, h) * WIDE_FONT;
  return w > width && w > 0 ? (h * width) / w : h;
}
