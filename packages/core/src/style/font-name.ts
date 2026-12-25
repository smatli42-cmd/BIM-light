// Jména písem a výchozí hodnoty textů. Bez dalších závislostí: čte je katalog položek kresby
// (drafting/draw-items.ts), který se sestavuje při načtení – import funkcí stylu by se zacyklil.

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

/** Upravené jméno písma: bez mezer na krajích a uvozovek; prázdné = null. */
export function cleanFontName(name: string): string | null {
  const n = name.replace(/["';]/g, '').trim();
  return n ? n.slice(0, FONT_NAME_MAX) : null;
}

export interface TextSettings {
  /** Výška písma nového textu a popisky (mm na papíře, ČSN EN ISO 3098: 2,5). */
  readonly height: number;
  /** Písmo textů a popisek bez vlastního písma; null = písmo výkresu stylu. */
  readonly fontFamily: string | null;
}

export const TEXT_DEFAULTS: TextSettings = { height: 2.5, fontFamily: null };
