// Nastavení kót ve stylu (pokyn uživatele 2026-11-30, průzkum `docs/STAV-koty-nastaveni.md`): obdoba
// Revit Dimension Type a Archicad Dimension Settings. Velikosti v mm na papíře (základ 29), tloušťky jen
// jako číslo pera (základ 32); null u pera = pero kót z funkce grafiky (základ 11). Chybějící položka ve
// stylu = hodnota z velikostí na papíře projektu (dosavadní vzhled, migrace 10 → 11).
import type { DisplaySettings, LineType, PaperSizes, Style } from './types.ts';

export const DIMENSION_MARKERS = ['tick', 'dot', 'arrow', 'open-arrow'] as const;
export type DimensionMarker = (typeof DIMENSION_MARKERS)[number];
export const DIMENSION_UNITS = ['mm', 'cm', 'm'] as const;
export type DimensionUnit = (typeof DIMENSION_UNITS)[number];

export interface DimensionSettings {
  /** Zakončení kótovací čáry: šikmá čárka 45° (ČSN), tečka, plná šipka, otevřená šipka. */
  readonly marker: DimensionMarker;
  /** Velikost zakončení (délka čárky / šipky, průměr tečky = polovina) v mm na papíře. */
  readonly markerSize: number;
  /** Pero zakončení (Revit Tick Mark Line Weight); null = pero kóty. */
  readonly markerPen: number | null;
  /**
   * Barva kót – čáry, zakončení i čísla (STAV-interier 4); null / chybí = barva z grafiky (kategorie kót).
   * Volitelné: výchozí nastavení je beze změny (staré kroky migrace dávají stejný výsledek, revize 03-3).
   */
  readonly color?: string | null;
  /** Typ kótovací a odkazových čar; null / chybí = plná. */
  readonly lineType?: LineType | null;
  /** Pero kótovací čáry; null = pero kót z grafiky stylu. */
  readonly linePen: number | null;
  /** Pero odkazových čar; null = pero kóty. */
  readonly extensionPen: number | null;
  /** Písmo čísla – jméno rodiny písma (Revit Text Font); null = písmo výkresu stylu. */
  readonly fontFamily: string | null;
  /** Výška čísla (výška číslic, ISO 3098) v mm. */
  readonly textHeight: number;
  readonly textBold: boolean;
  /** Mezera mezi kótovací čarou a číslem (Revit Text Offset). */
  readonly textGap: number;
  /** Mezera odkazové čáry od prvku (Revit Witness Line Gap to Element). */
  readonly extensionGap: number;
  /** Přesah odkazové čáry za kótovací čáru (Revit Witness Line Extension). */
  readonly extensionOvershoot: number;
  /** Přesah kótovací čáry za krajní odkazovou čáru (Revit Dimension Line Extension). */
  readonly lineExtension: number;
  /** Pevná délka odkazové čáry od kótovací čáry (Revit Fixed to Dimension Line); null = k prvku. */
  readonly extensionLength: number | null;
  readonly unit: DimensionUnit;
  /** Počet desetinných míst. */
  readonly decimals: number;
  /** Ponechat koncové nuly („2,50“); false = „2,5“ (Revit Suppress trailing 0's). */
  readonly trailingZeros: boolean;
  /** Mezera mezi tisíci („12 450“). */
  readonly thousandsSeparator: boolean;
}

/** Formát čísla kóty (část nastavení). */
export type DimensionFormat = Pick<
  DimensionSettings,
  'unit' | 'decimals' | 'trailingZeros' | 'thousandsSeparator'
>;

/** Formát čísla dosud: mm, nejvýš 1 desetinné místo bez koncových nul, mezera tisíců. */
export const DEFAULT_DIMENSION_FORMAT: DimensionFormat = {
  unit: 'mm',
  decimals: 1,
  trailingZeros: false,
  thousandsSeparator: true,
};

/** Výchozí nastavení odvozené z velikostí na papíře (dosavadní vzhled kót). */
export function dimensionDefaults(paper: PaperSizes): DimensionSettings {
  return {
    marker: 'tick',
    markerSize: paper.dimensionTick,
    markerPen: null,
    linePen: null,
    extensionPen: null,
    fontFamily: null,
    textHeight: paper.dimensionText,
    textBold: false,
    textGap: paper.dimensionTextGap,
    extensionGap: paper.extensionGap,
    extensionOvershoot: paper.extensionOvershoot,
    lineExtension: 0,
    extensionLength: null,
    ...DEFAULT_DIMENSION_FORMAT,
  };
}

/** Úplné nastavení kót stylu (uložené položky přes výchozí). */
export function resolveDimensionSettings(
  display: DisplaySettings,
  style: Style | undefined,
): DimensionSettings {
  return { ...dimensionDefaults(display.paperSizes), ...style?.dimension };
}

/** Rozsahy číselných položek (mm na papíře / počet míst) – pro příkaz i UI. */
export const DIMENSION_RANGES = {
  markerSize: [0.5, 10],
  textHeight: [1, 10],
  textGap: [0, 5],
  extensionGap: [0, 10],
  extensionOvershoot: [0, 10],
  lineExtension: [0, 10],
  extensionLength: [1, 50],
  decimals: [0, 3],
} as const;

/** České názvy položek (UI, nápověda, dotaz). */
export const DIMENSION_LABELS: Readonly<Record<keyof DimensionSettings, string>> = {
  marker: 'Zakončení',
  markerSize: 'Velikost zakončení',
  markerPen: 'Pero zakončení',
  color: 'Barva kót',
  lineType: 'Typ čáry kót',
  linePen: 'Pero kótovací čáry',
  extensionPen: 'Pero odkazových čar',
  fontFamily: 'Písmo čísla',
  textHeight: 'Výška čísla',
  textBold: 'Tučné číslo',
  textGap: 'Mezera čísla nad čarou',
  extensionGap: 'Mezera odkazové čáry od prvku',
  extensionOvershoot: 'Přesah odkazové čáry za kótovací',
  lineExtension: 'Přesah kótovací čáry za odkazovou',
  extensionLength: 'Pevná délka odkazové čáry',
  unit: 'Jednotky',
  decimals: 'Desetinná místa',
  trailingZeros: 'Koncové nuly',
  thousandsSeparator: 'Mezera mezi tisíci',
};

export const MARKER_LABELS: Readonly<Record<DimensionMarker, string>> = {
  tick: 'Šikmá čárka 45°',
  dot: 'Tečka',
  arrow: 'Plná šipka',
  'open-arrow': 'Otevřená šipka',
};

/** Nastavení kót pohledu nebo řezu (podle jeho stylu). */
export const viewDimensionSettings = (
  display: DisplaySettings,
  view: { readonly styleId: string },
): DimensionSettings => resolveDimensionSettings(display, display.styles[view.styleId]);
