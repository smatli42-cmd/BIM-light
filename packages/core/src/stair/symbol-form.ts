// Značka schodiště v info boxu (koncepce rozhraní: rychlá volba nad položkami kresby, vzor layered/view-scope.ts):
// platné hodnoty voleb v pohledu a úprava pro display.setItems. Mění se to patro, které platí – styl pohledu,
// nebo místní úprava, když ji pohled u té položky má. „Žádný“ = skrytá položka.
import type { Id } from '../ids/index.ts';
import { drawItem } from '../style/items/catalog.ts';
import type { ItemPatches } from '../style/items/store.ts';
import type { ItemOption, OptionValue } from '../style/items/types.ts';
import { viewItemSpec } from '../style/items/view-items.ts';
import type { DisplaySettings } from '../style/types.ts';
import type { View } from '../view/types.ts';

/** Hodnota výběru „nekreslí se“. */
export const SYMBOL_OFF = 'none';

interface FieldDef {
  readonly item: 'stair.breakLine' | 'stair.label' | 'stair.numbers' | 'stair.upper';
  readonly option: string;
  readonly label: string;
  /** Název volby „žádný“; chybí = pole ji nenabízí (číslování). */
  readonly off?: string;
}

const FIELDS = {
  break: { item: 'stair.breakLine', option: 'shape', label: 'Zlom', off: 'bez zlomu' },
  label: { item: 'stair.label', option: 'content', label: 'Popis', off: 'bez popisu' },
  numbers: { item: 'stair.numbers', option: 'which', label: 'Čísla stupňů', off: 'bez čísel' },
  numbering: { item: 'stair.numbers', option: 'numbering', label: 'Číslování' },
  upper: { item: 'stair.upper', option: 'extent', label: 'Podlaží nad', off: 'nekreslit' },
} as const satisfies Record<string, FieldDef>;

export type SymbolFieldId = keyof typeof FIELDS;
export const SYMBOL_FIELD_IDS = Object.keys(FIELDS) as SymbolFieldId[];

export interface SymbolField {
  readonly id: SymbolFieldId;
  readonly label: string;
  readonly value: string;
  readonly items: readonly (readonly [string, string])[];
}

/** Výběrová pole značky s hodnotou platnou v pohledu. */
export function stairSymbolFields(display: DisplaySettings, view: View): SymbolField[] {
  return SYMBOL_FIELD_IDS.map((id) => {
    const f: FieldDef = FIELDS[id];
    const spec = viewItemSpec(display, view, f.item);
    const names = (drawItem(f.item)?.options?.[f.option] as ItemOption).names ?? {};
    const off = f.off !== undefined && !spec.visible.value;
    return {
      id,
      label: f.label,
      value: off ? SYMBOL_OFF : String(spec.options[f.option]?.value),
      items: [...Object.entries(names), ...(f.off ? [[SYMBOL_OFF, f.off] as const] : [])],
    };
  });
}

/** Cíl a úprava položek pro příkaz display.setItems. */
export interface SymbolEdit {
  readonly styleId?: Id;
  readonly viewId?: Id;
  readonly items: ItemPatches;
}

const edit = (view: View, item: string, patch: NonNullable<ItemPatches[string]>): SymbolEdit => ({
  ...(view.local.items?.[item] ? { viewId: view.id } : { styleId: view.styleId }),
  items: { [item]: patch },
});

/** Změna výběrového pole; „vidět“ se zapíše, jen když se mění. */
export function stairSymbolEdit(
  display: DisplaySettings,
  view: View,
  id: SymbolFieldId,
  value: string,
): SymbolEdit {
  const f: FieldDef = FIELDS[id];
  if (value === SYMBOL_OFF && f.off) return edit(view, f.item, { visible: false });
  const shown = f.off === undefined || viewItemSpec(display, view, f.item).visible.value;
  return edit(view, f.item, { ...(shown ? {} : { visible: true }), options: { [f.option]: value } });
}

/** Výstupní čára i přes podestu a popis ramen v řezu (zaškrtávátka). */
export const stairSymbolChecks = (display: DisplaySettings, view: View) => ({
  landing: viewItemSpec(display, view, 'stair.walkLine').options.overLanding?.value === true,
  sectionLabel: viewItemSpec(display, view, 'stair.sectionLabel').visible.value,
});

export const stairSymbolCheckEdit = (
  view: View,
  check: keyof ReturnType<typeof stairSymbolChecks>,
  on: OptionValue & boolean,
): SymbolEdit =>
  check === 'landing'
    ? edit(view, 'stair.walkLine', { options: { overLanding: on } })
    : edit(view, 'stair.sectionLabel', { visible: on });

/** Položky, které info box mění. */
const LOCAL_ITEMS: readonly string[] = [
  ...new Set(Object.values(FIELDS).map((f) => f.item)),
  'stair.walkLine',
  'stair.sectionLabel',
];

/** Má pohled značku schodiště místně jinak než styl? */
export const stairSymbolLocal = (view: View): boolean =>
  LOCAL_ITEMS.some((k) => view.local.items?.[k] !== undefined);
