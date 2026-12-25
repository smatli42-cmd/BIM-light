// Písmo výkresu (pokyn uživatele 2026-11-30: „nastavitelné písmo, co mám ve Windows“; Revit Text Font).
// Ukládá se jen jméno rodiny písma (text), ne soubor. Jádro canvas nezná: textové primitivum nese jméno
// rodiny a vykreslení ho použije; nenainstalované písmo nahradí ISOCPEUR → osifont → Arial Narrow → bezpatkové.
import type { Primitive } from '../drawing/primitives.ts';
import type { GraphicView } from '../view/types.ts';
import { viewItemSpec } from './items/view-items.ts';
import type { DisplaySettings } from './types.ts';

/** Výchozí písmo výkresu (ISO 3098, pokyn uživatele 2026-11-30). */
export const DEFAULT_DRAWING_FONT = 'ISOCPEUR';

/** Běžná písma pro výběr, když systém seznam nainstalovaných písem nedá. */
export const COMMON_FONTS = [
  'ISOCPEUR',
  'osifont',
  'Arial',
  'Arial Narrow',
  'Calibri',
  'Segoe UI',
  'Times New Roman',
] as const;

/** Nejdelší jméno rodiny písma (kontrola parametrů). */
export const FONT_NAME_MAX = 100;

/** Písmo výkresu pohledu nebo řezu (položka text.drawing: styl + místní úprava). */
export const viewDrawingFont = (display: DisplaySettings, view: GraphicView): string =>
  cleanFontName(String(viewItemSpec(display, view, 'text.drawing').options['font']?.value ?? '')) ??
  DEFAULT_DRAWING_FONT;

/** Textům bez vlastního písma doplní písmo výkresu stylu (výchozí písmo se nezapisuje). */
export function withDrawingFont(primitives: readonly Primitive[], font: string): Primitive[] {
  if (font === DEFAULT_DRAWING_FONT) return [...primitives];
  return primitives.map((p) => (p.kind === 'text' && !p.font ? { ...p, font } : p));
}

/** Upravené jméno písma: bez mezer na krajích a uvozovek; prázdné = null. */
export function cleanFontName(name: string): string | null {
  const n = name.replace(/["';]/g, '').trim();
  return n ? n.slice(0, FONT_NAME_MAX) : null;
}
