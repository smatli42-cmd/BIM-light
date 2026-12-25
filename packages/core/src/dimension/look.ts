// Vzhled délkové kóty z položek kresby (style/items/, etapa NZ6): čáry, zakončení a číslo z funkce grafiky
// (6 pater, základ 11), velikosti a formát čísla z voleb položek. Kóta bez pohledu (editor razítka) má tovární
// vzhled z velikostí na papíře projektu.
import type { Stroke } from '../drawing/primitives.ts';
import { cleanFontName } from '../style/drawing-font.ts';
import { dimensionDefaults, type DimensionSettings } from '../style/dimension-settings.ts';
import { resolveGraphics, type GraphicsResult } from '../style/graphics.ts';
import type { ItemKey } from '../style/items/catalog.ts';
import type { ItemState } from '../style/items/resolve.ts';
import type { OptionValue } from '../style/items/types.ts';
import { viewItemSpec } from '../style/items/view-items.ts';
import type { ElementFacts } from '../style/conditions.ts';
import type { DisplaySettings, PaperSizes, ResolvedEffect } from '../style/types.ts';
import type { GraphicView } from '../view/types.ts';
import { DIMENSION_LINE_ITEMS } from './line-items.ts';

/** Hotový vzhled jedné kóty; null = část se nekreslí. */
export interface DimensionLook {
  readonly visible: boolean;
  readonly set: DimensionSettings;
  readonly line: Stroke | null;
  readonly extension: Stroke | null;
  readonly marker: Stroke | null;
  /** Barva čísla. */
  readonly text: string | null;
}

/** Velikosti a formát z voleb položek; `opt` vrátí hodnotu volby položky. */
function settingsOf(opt: (key: ItemKey, name: string) => OptionValue | undefined): DimensionSettings {
  const length = Number(opt('dimension.extension', 'length'));
  return {
    marker: opt('dimension.marker', 'shape') as DimensionSettings['marker'],
    markerSize: Number(opt('dimension.marker', 'size')),
    fontFamily: cleanFontName(String(opt('dimension.text', 'font') ?? '')),
    textHeight: Number(opt('dimension.text', 'size')),
    textBold: opt('dimension.text', 'bold') === true,
    textGap: Number(opt('dimension.text', 'gap')),
    extensionGap: Number(opt('dimension.extension', 'gap')),
    extensionOvershoot: Number(opt('dimension.extension', 'overshoot')),
    lineExtension: Number(opt('dimension.line', 'extension')),
    extensionLength: length > 0 ? length : null,
    unit: opt('dimension.text', 'unit') as DimensionSettings['unit'],
    decimals: Number(opt('dimension.text', 'decimals')),
    trailingZeros: opt('dimension.text', 'trailingZeros') === true,
    thousandsSeparator: opt('dimension.text', 'thousands') !== false,
  };
}

/** Velikosti a formát kót pohledu nebo řezu (styl + místní úprava) – rozložení bez konkrétní kóty. */
export function viewDimensionSettings(display: DisplaySettings, view: GraphicView): DimensionSettings {
  const spec = (key: ItemKey) => viewItemSpec(display, view, key).options;
  return settingsOf((key, name) => spec(key)[name]?.value);
}

const strokeOf = (s: ItemState): Stroke | null =>
  s.visible ? { pen: s.pen, color: s.color, lineType: s.lineType } : null;

/** Vzhled kóty z výsledku funkce grafiky. */
export function dimensionLook(g: GraphicsResult): DimensionLook {
  const s = {
    'dimension.line': g.itemState('dimension.line'),
    'dimension.extension': g.itemState('dimension.extension'),
    'dimension.marker': g.itemState('dimension.marker'),
    'dimension.text': g.itemState('dimension.text'),
  } as const;
  const text = s['dimension.text'];
  return {
    visible: g.effect.visible,
    set: settingsOf((key, name) => s[key as keyof typeof s].options[name]),
    line: strokeOf(s['dimension.line']),
    extension: strokeOf(s['dimension.extension']),
    marker: strokeOf(s['dimension.marker']),
    text: text.visible ? text.color : null,
  };
}

/** Kreslí se z kóty aspoň jedna část? */
export const dimensionLookShown = (l: DimensionLook): boolean =>
  l.visible && !!(l.line ?? l.extension ?? l.marker ?? l.text);

/** Vzhled kóty s danými fakty v pohledu. */
export const dimensionLookIn = (
  display: DisplaySettings,
  view: GraphicView,
  f: ElementFacts,
): DimensionLook => dimensionLook(resolveGraphics(display, view, f));

/** Tovární vzhled kóty bez pohledu a stylu (editor razítka a bloku): velikosti na papíře projektu. */
export function paperDimensionLook(paper: PaperSizes, g: ResolvedEffect): DimensionLook {
  const lineType = DIMENSION_LINE_ITEMS[0].defaults.medium.lineType ?? g.lineType;
  const stroke: Stroke = { pen: g.projectionPen, color: g.lineColor, lineType };
  return {
    visible: g.visible,
    set: dimensionDefaults(paper),
    line: stroke,
    extension: stroke,
    marker: stroke,
    text: g.lineColor,
  };
}
