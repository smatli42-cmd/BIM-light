// Písmo výkresu (pokyn uživatele 2026-11-30: „nastavitelné písmo, co mám ve Windows“; Revit Text Font).
// Ukládá se jen jméno rodiny písma (text), ne soubor. Jádro canvas nezná: textové primitivum nese jméno
// rodiny a vykreslení ho použije; nenainstalované písmo nahradí ISOCPEUR → osifont → Arial Narrow → bezpatkové.
import type { Primitive } from '../drawing/primitives.ts';
import type { GraphicView } from '../view/types.ts';
import { cleanFontName, DEFAULT_DRAWING_FONT } from './font-name.ts';
import { viewItemSpec } from './items/view-items.ts';
import type { DisplaySettings } from './types.ts';

export * from './font-name.ts';

/** Písmo výkresu pohledu nebo řezu (položka text.drawing: styl + místní úprava). */
export const viewDrawingFont = (display: DisplaySettings, view: GraphicView): string =>
  cleanFontName(String(viewItemSpec(display, view, 'text.drawing').options['font']?.value ?? '')) ??
  DEFAULT_DRAWING_FONT;

/** Textům bez vlastního písma doplní písmo výkresu stylu (výchozí písmo se nezapisuje). */
export function withDrawingFont(primitives: readonly Primitive[], font: string): Primitive[] {
  if (font === DEFAULT_DRAWING_FONT) return [...primitives];
  return primitives.map((p) => (p.kind === 'text' && !p.font ? { ...p, font } : p));
}
