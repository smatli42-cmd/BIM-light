// Okno Nastavení kót (vzor stair/symbol-form.ts): rychlá pole nad položkami kresby `dimension.*` – platné hodnoty
// v pohledu nebo řezu a úprava pro display.setItems. Barva a typ čáry se zapíšou do víc položek najednou.
import { drawItem, type ItemKey } from '../style/items/catalog.ts';
import type { ItemPatches } from '../style/items/store.ts';
import type { ItemOption, ItemValue, OptionValue } from '../style/items/types.ts';
import type { DimensionSettings } from '../style/dimension-settings.ts';
import type { DisplaySettings } from '../style/types.ts';
import type { LineType } from '../line-type/library.ts';
import type { GraphicView } from '../view/types.ts';
import { viewDimensionSettings } from './look.ts';

/** Hodnoty okna; pero, barva a typ čáry null = podle grafiky stylu. */
export interface DimensionForm extends DimensionSettings {
  readonly linePen: number | null;
  readonly extensionPen: number | null;
  readonly markerPen: number | null;
  readonly color: string | null;
  readonly lineType: LineType | null;
}

export type DimensionField = keyof DimensionForm;
type Field = {
  readonly items: readonly ItemKey[];
  readonly label: string;
} & ({ readonly option: string } | { readonly prop: 'pen' | 'color' | 'lineType' });

const LINES = ['dimension.line', 'dimension.extension'] as const;
const [LINE, EXT, MARK, TEXT] = [
  ['dimension.line'],
  ['dimension.extension'],
  ['dimension.marker'],
  ['dimension.text'],
] as const;

const LEVELS = ['levelDim.mark', 'levelDim.text'] as const;

const FIELDS: Readonly<Record<DimensionField, Field>> = {
  marker: { items: MARK, option: 'shape', label: 'Zakončení' },
  markerSize: { items: MARK, option: 'size', label: 'Velikost zakončení' },
  markerPen: { items: MARK, prop: 'pen', label: 'Pero zakončení' },
  // Barva platí i pro výškové kóty (STAV-interier 4).
  color: { items: [...LINES, ...MARK, ...TEXT, ...LEVELS], prop: 'color', label: 'Barva kót' },
  lineType: { items: LINES, prop: 'lineType', label: 'Typ čáry kót' },
  linePen: { items: LINE, prop: 'pen', label: 'Pero kótovací čáry' },
  extensionPen: { items: EXT, prop: 'pen', label: 'Pero odkazových čar' },
  fontFamily: { items: TEXT, option: 'font', label: 'Písmo čísla' },
  textHeight: { items: TEXT, option: 'size', label: 'Výška čísla' },
  textBold: { items: TEXT, option: 'bold', label: 'Tučné číslo' },
  textGap: { items: TEXT, option: 'gap', label: 'Mezera čísla nad čarou' },
  extensionGap: { items: EXT, option: 'gap', label: 'Mezera odkazové čáry od prvku' },
  extensionOvershoot: { items: EXT, option: 'overshoot', label: 'Přesah odkazové čáry za kótovací' },
  lineExtension: { items: LINE, option: 'extension', label: 'Přesah kótovací čáry za odkazovou' },
  extensionLength: { items: EXT, option: 'length', label: 'Pevná délka odkazové čáry' },
  unit: { items: TEXT, option: 'unit', label: 'Jednotky' },
  decimals: { items: TEXT, option: 'decimals', label: 'Desetinná místa' },
  trailingZeros: { items: TEXT, option: 'trailingZeros', label: 'Koncové nuly' },
  thousandsSeparator: { items: TEXT, option: 'thousands', label: 'Mezera mezi tisíci' },
};

/** Položky kót, které okno upravuje celé (Výchozí ČSN). */
export const DIMENSION_FORM_ITEMS: readonly ItemKey[] = [...LINES, ...MARK, ...TEXT];
/** Všechno, co okno mění: kóty, barva výškových kót a písmo výkresu a textů (Uložit jako styl). */
export const DIMENSION_DIALOG_ITEMS: readonly ItemKey[] = [
  ...DIMENSION_FORM_ITEMS,
  ...LEVELS,
  'text.drawing',
  'text.draft',
];

export const dimensionFieldLabel = (k: DimensionField): string => FIELDS[k].label;

/** Rozsah číselného pole z popisu volby. */
export function dimensionFieldRange(k: DimensionField): readonly [number, number] {
  const f = FIELDS[k];
  const o = 'option' in f ? (drawItem(f.items[0] ?? '')?.options?.[f.option] as ItemOption) : undefined;
  return [o?.min ?? 0, o?.max ?? 100];
}

/** Vlastní hodnota uložená v pohledu, jinak ve stylu; nic = null. */
function stored<K extends 'pen' | 'color' | 'lineType'>(
  display: DisplaySettings,
  view: GraphicView,
  item: ItemKey,
  prop: K,
): NonNullable<ItemValue[K]> | null {
  const own = view.local.items?.[item]?.[prop];
  return own ?? display.styles[view.styleId]?.items?.[item]?.[prop] ?? null;
}

export function dimensionForm(display: DisplaySettings, view: GraphicView): DimensionForm {
  return {
    ...viewDimensionSettings(display, view),
    linePen: stored(display, view, 'dimension.line', 'pen'),
    extensionPen: stored(display, view, 'dimension.extension', 'pen'),
    markerPen: stored(display, view, 'dimension.marker', 'pen'),
    color: stored(display, view, 'dimension.line', 'color'),
    lineType: stored(display, view, 'dimension.line', 'lineType'),
  };
}

/** Úprava položek z hodnot okna; null = výchozí. */
export function dimensionFormPatches(values: Partial<DimensionForm>): ItemPatches {
  const out: Record<string, { [k: string]: unknown; options?: Record<string, OptionValue | null> }> = {};
  for (const [k, v] of Object.entries(values)) {
    const f = FIELDS[k as DimensionField];
    for (const item of f.items) {
      const patch = (out[item] ??= {});
      if ('prop' in f) patch[f.prop] = v;
      else patch.options = { ...patch.options, [f.option]: v as OptionValue | null };
    }
  }
  return out as ItemPatches;
}
