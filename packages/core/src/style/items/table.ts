// Tabulka nastavení zobrazení: řádky = významy čar a položky kresby s účinnými hodnotami pro styl nebo pohled,
// příznakem „upraveno“ a důvodem. Z ní se generuje okno Nastavení zobrazení i dotaz display.items (základ 15).
import type { GraphicView } from '../../view/types.ts';
import type { Reason } from '../reason.ts';
import type { DisplaySettings, Style } from '../types.ts';
import { DRAW_ITEMS } from './catalog.ts';
import { LINE_MEANING_DEFS, resolveMeaning, type LineMeaningDef } from './meanings.ts';
import { itemSpec, type ItemSpec } from './resolve.ts';
import type { DrawItem, ItemDetail, ItemValue, LineMeaning, LineMeaningKey } from './types.ts';
import { itemContext, specIn, styleItemContext } from './view-items.ts';

export interface ItemRow {
  readonly def: DrawItem;
  readonly spec: ItemSpec;
  /** Hodnota uložená v cíli (stylu, nebo místní úpravě pohledu); chybí = výchozí. */
  readonly stored: ItemValue | undefined;
}

export interface MeaningRow {
  readonly def: LineMeaningDef;
  readonly pen: LineMeaning['pen'];
  readonly lineType: LineMeaning['lineType'];
  readonly why: { readonly pen: Reason; readonly lineType: Reason };
  /** Styl má vlastní hodnotu (jinou cestou než projekt); u projektu: liší se od tovární. */
  readonly modified: boolean;
}

/** Položky ve stylu: účinná hodnota = katalog pro podrobnost stylu + `style.items`. */
export function styleItemRows(display: DisplaySettings, style: Style): ItemRow[] {
  const ctx = styleItemContext(display, style);
  return DRAW_ITEMS.map((def) => ({ def, spec: specIn(ctx, def), stored: style.items?.[def.key] }));
}

/** Položky v pohledu: styl pohledu + místní úprava; „upraveno“ = uloženo v pohledu. */
export function viewItemRows(display: DisplaySettings, view: GraphicView): ItemRow[] {
  const ctx = itemContext(display, view);
  return DRAW_ITEMS.map((def) => ({ def, spec: specIn(ctx, def), stored: view.local.items?.[def.key] }));
}

/**
 * Tovární hodnoty pro podrobnost (NZ2, sloupce „Podrobnosti“): jen patro 1 – katalog a významy čar projektu,
 * bez stylu. Úprava těchto hodnot v projektu přijde v NZ7; zatím jen ke čtení.
 */
export function detailItemRows(display: DisplaySettings, detail: ItemDetail): ItemRow[] {
  const meaning = (key: LineMeaningKey) => resolveMeaning(display, undefined, key);
  return DRAW_ITEMS.map((def) => ({
    def,
    spec: itemSpec(def, detail, [], meaning, display.paperSizes),
    stored: undefined,
  }));
}

/** Významy čar projektu (bez stylu), nebo účinné ve stylu. */
export function meaningRows(display: DisplaySettings, style?: Style): MeaningRow[] {
  return LINE_MEANING_DEFS.map((def) => {
    const m = resolveMeaning(display, style, def.key);
    const own = style?.lineMeanings?.[def.key];
    const changed = m.pen.value !== def.factory.pen || m.lineType.value !== def.factory.lineType;
    return {
      def,
      pen: m.pen.value,
      lineType: m.lineType.value,
      why: { pen: m.pen.why, lineType: m.lineType.why },
      modified: style ? own !== undefined && Object.keys(own).length > 0 : changed,
    };
  });
}

/** Řádek položky jako prostá data (dotaz pro AI). */
export const itemRowData = (r: ItemRow) => ({
  key: r.def.key,
  group: r.def.group,
  label: r.def.label,
  description: r.def.description,
  kind: r.def.kind,
  views: r.def.views,
  /** Jde nastavit pero, typ čáry a barva (jinak jen vidět / skrýt). */
  hasLine: r.def.line !== undefined,
  /** Jde skrýt (jinak má jen volby). */
  canHide: !r.def.always,
  visible: r.spec.visible.value,
  ...(r.def.line
    ? {
        line: r.spec.line.value,
        pen: r.spec.pen.value,
        lineType: r.spec.lineType.value,
        color: r.spec.color.value,
      }
    : {}),
  ...(r.def.options
    ? {
        options: Object.fromEntries(
          Object.entries(r.def.options).map(([name, o]) => [
            name,
            { ...o, value: r.spec.options[name]?.value },
          ]),
        ),
      }
    : {}),
  modified: r.stored !== undefined,
  why: {
    visible: r.spec.visible.why,
    ...(r.def.line ? { pen: r.spec.pen.why, lineType: r.spec.lineType.why, color: r.spec.color.why } : {}),
    ...(r.def.options
      ? { options: Object.fromEntries(Object.entries(r.spec.options).map(([k, p]) => [k, p.why])) }
      : {}),
  },
});

export const meaningRowData = (r: MeaningRow) => ({
  key: r.def.key,
  label: r.def.label,
  description: r.def.description,
  pen: r.pen,
  lineType: r.lineType,
  factory: r.def.factory,
  modified: r.modified,
  why: r.why,
});
