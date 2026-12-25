// Velikosti a formát délkové kóty pro rozložení a kresbu: hodnoty voleb položek `dimension.*` (NZ6,
// dimension/look.ts) složené na jednom místě. Velikosti v mm na papíře (základ 29); čáry a barvy sem nepatří,
// dá je funkce grafiky (základy 11, 32).
import type { PaperSizes } from './types.ts';

export const DIMENSION_MARKERS = ['tick', 'dot', 'arrow', 'open-arrow'] as const;
export type DimensionMarker = (typeof DIMENSION_MARKERS)[number];
export const DIMENSION_UNITS = ['mm', 'cm', 'm'] as const;
export type DimensionUnit = (typeof DIMENSION_UNITS)[number];

export interface DimensionSettings {
  /** Zakončení kótovací čáry: šikmá čárka 45° (ČSN), tečka, plná šipka, otevřená šipka. */
  readonly marker: DimensionMarker;
  /** Velikost zakončení (délka čárky / šipky, průměr tečky = polovina) v mm na papíře. */
  readonly markerSize: number;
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

export const MARKER_LABELS: Readonly<Record<DimensionMarker, string>> = {
  tick: 'Šikmá čárka 45°',
  dot: 'Tečka',
  arrow: 'Plná šipka',
  'open-arrow': 'Otevřená šipka',
};
