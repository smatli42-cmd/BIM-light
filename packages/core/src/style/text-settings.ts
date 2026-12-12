// Výchozí písmo a výška textu a popisky 2D kresby ve stylu (připomínka uživatele 2026-12-12: „u textu nejde
// menit pismo, velikost pisma“; koordinátor: výchozí hodnoty patří do stylu jako ostatní anotace – obdoba
// Revit Text Type). Nový text dostane výšku ze stylu pohledu; písmo bez vlastního = písmo textů stylu, jinak
// písmo výkresu stylu.
import type { Style } from './types.ts';

export interface TextSettings {
  /** Výška písma nového textu a popisky (mm na papíře, ČSN EN ISO 3098: 2,5). */
  readonly height: number;
  /** Písmo textů a popisek bez vlastního písma; null = písmo výkresu stylu. */
  readonly fontFamily: string | null;
}

export const TEXT_DEFAULTS: TextSettings = { height: 2.5, fontFamily: null };

/** Nastavení textů stylu (chybí = výchozí). */
export const styleTextSettings = (style: Style | undefined): TextSettings => ({
  ...TEXT_DEFAULTS,
  ...style?.text,
});
