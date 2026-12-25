// Výchozí písmo a výška textu a popisky 2D kresby (připomínka uživatele 2026-12-12: „u textu nejde menit pismo,
// velikost pisma“; obdoba Revit Text Type) z položky kresby `text.draft`: nový text dostane výšku pohledu; písmo bez
// vlastního = písmo textů, jinak písmo výkresu.
import type { GraphicView } from '../view/types.ts';
import { cleanFontName } from './drawing-font.ts';
import { viewItemSpec } from './items/view-items.ts';
import type { DisplaySettings } from './types.ts';

export interface TextSettings {
  /** Výška písma nového textu a popisky (mm na papíře, ČSN EN ISO 3098: 2,5). */
  readonly height: number;
  /** Písmo textů a popisek bez vlastního písma; null = písmo výkresu stylu. */
  readonly fontFamily: string | null;
}

export const TEXT_DEFAULTS: TextSettings = { height: 2.5, fontFamily: null };

/** Nastavení textů pohledu nebo řezu (styl + místní úprava); bez pohledu výchozí. */
export function viewTextSettings(display: DisplaySettings, view: GraphicView | undefined): TextSettings {
  if (!view) return TEXT_DEFAULTS;
  const { options } = viewItemSpec(display, view, 'text.draft');
  return {
    height: Number(options['size']?.value ?? TEXT_DEFAULTS.height),
    fontFamily: cleanFontName(String(options['font']?.value ?? '')),
  };
}
