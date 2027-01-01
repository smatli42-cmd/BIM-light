// Práce s jednotlivými úpravami pohledu (návrh šablon a pohledů 3.2–3.4): vrátit vybrané, přenést je na jiný
// pohled a přesunout je do stylu. Úprava se vybírá podle id z výčtu `viewDiff` („část:klíč“).
import type { Id } from '../ids/index.ts';
import type { Category } from '../model/categories.ts';
import { withItems } from '../style/items/store.ts';
import type { DisplaySettings, Style } from '../style/types.ts';
import { parseDiffId, viewDiff, type ViewDiffPart } from './diff.ts';
import { layerState, PHASE_ALL } from './effective.ts';
import type { View, ViewLocalOverrides } from './types.ts';

/** Rozpracované místní úpravy: pole smí být undefined, `tidy` je pak odebere. */
type Loose = { -readonly [K in keyof ViewLocalOverrides]?: ViewLocalOverrides[K] | undefined };

type Pick = { readonly part: ViewDiffPart; readonly key: string };

/** Vybrané úpravy; `ids` chybí = všechny z výčtu. Neznámé id = chyba (vrací jeho text). */
export function pickEntries(display: DisplaySettings, view: View, ids?: readonly string[]): Pick[] | string {
  if (!ids) return viewDiff(display, view).map((e) => ({ part: e.part, key: e.key }));
  const out: Pick[] = [];
  for (const id of ids) {
    const p = parseDiffId(id);
    if (!p) return id;
    out.push(p);
  }
  return out;
}

const omit = <T>(
  rec: Readonly<Record<string, T>> | undefined,
  key: string,
): Record<string, T> | undefined => {
  if (!rec) return undefined;
  const { [key]: _drop, ...rest } = rec;
  return Object.keys(rest).length ? rest : undefined;
};

/** Místní úpravy bez prázdných polí. */
function tidy(local: Loose): ViewLocalOverrides {
  return Object.fromEntries(
    Object.entries(local).filter(
      ([, v]) =>
        v !== undefined &&
        !(Array.isArray(v) && !v.length) &&
        !(typeof v === 'object' && !Object.keys(v as object).length),
    ),
  ) as ViewLocalOverrides;
}

/** Kombinace vrstev pohledu do záznamu (pole je nepovinné: undefined ho nezaloží). */
const combination = (id: Id | null | undefined) => (id === undefined ? {} : { layerCombinationId: id });

/** Pohled bez vybraných úprav (↺ jedné úpravy, „Vrátit vybrané k stylu“). */
export function removeEntries(view: View, picks: readonly Pick[]): View {
  let local: Loose = { ...view.local };
  let { phaseFilterId, layerCombinationId } = view;
  for (const { part, key } of picks) {
    if (part === 'layer') local = { ...local, layerStates: omit(local.layerStates, key) };
    else if (part === 'item') local = { ...local, items: omit(local.items, key) };
    else if (part === 'category') local = { ...local, categoryGraphics: omit(local.categoryGraphics, key) };
    else if (part === 'rule') local = { ...local, ruleIds: local.ruleIds?.filter((id) => id !== key) };
    else if (part === 'detail') local = { ...local, detail: undefined };
    else if (part === 'overrideCombination') local = { ...local, overrideCombinationId: undefined };
    else if (part === 'layerCombination') layerCombinationId = null;
    else if (part === 'phase') phaseFilterId = null;
  }
  return { ...view, local: tidy(local), phaseFilterId, ...combination(layerCombinationId) };
}

/** Cílový pohled s vybranými úpravami zdroje (kapátko; stejný klíč v cíli se přepíše). */
export function copyEntries(display: DisplaySettings, from: View, to: View, picks: readonly Pick[]): View {
  const src = from.local;
  let local: Loose = { ...to.local };
  let { phaseFilterId, layerCombinationId } = to;
  for (const { part, key } of picks) {
    if (part === 'layer') {
      const st = src.layerStates?.[key] ?? layerState(display, from, key);
      local = { ...local, layerStates: { ...local.layerStates, [key]: st } };
    } else if (part === 'item' && src.items?.[key])
      local = { ...local, items: { ...local.items, [key]: src.items[key] } };
    else if (part === 'category' && src.categoryGraphics?.[key as Category])
      local = {
        ...local,
        categoryGraphics: { ...local.categoryGraphics, [key]: src.categoryGraphics[key as Category] },
      };
    else if (part === 'rule' && !local.ruleIds?.includes(key))
      local = { ...local, ruleIds: [...(local.ruleIds ?? []), key] };
    else if (part === 'detail' && src.detail) local = { ...local, detail: src.detail };
    else if (part === 'overrideCombination' && src.overrideCombinationId)
      local = { ...local, overrideCombinationId: src.overrideCombinationId };
    else if (part === 'layerCombination') layerCombinationId = from.layerCombinationId;
    else if (part === 'phase') phaseFilterId = from.phaseFilterId;
  }
  return { ...to, local: tidy(local), phaseFilterId, ...combination(layerCombinationId) };
}

/** Výsledek přesunu úprav do stylu: nové nastavení zobrazení a pohled bez přesunutých úprav. */
export interface ToStyle {
  readonly display: DisplaySettings;
  readonly view: View;
}

/** Úprava se do stylu nepřenesla celá (nebo by v pohledu přestala platit) → v pohledu zůstane. */
const KEEP = 'keep';
type Kept = typeof KEEP;

function moveOne(
  d: DisplaySettings,
  style: Style,
  view: View,
  { part, key }: Pick,
): [DisplaySettings, Style, (Kept | undefined)?] {
  const l = view.local;
  if (part === 'layer') {
    const combo = d.layerCombinations[style.layerCombinationId];
    const st = l.layerStates?.[key];
    if (!combo || !st) return [d, style, KEEP];
    // Pohled s vlastní kombinací vrstev kombinaci stylu nečte → úprava zůstane i v pohledu (jako u pravidel).
    const own = !!view.layerCombinationId && view.layerCombinationId !== combo.id;
    const next = { ...combo, states: { ...combo.states, [key]: st } };
    return [
      { ...d, layerCombinations: { ...d.layerCombinations, [combo.id]: next } },
      style,
      own ? KEEP : undefined,
    ];
  }
  if (part === 'rule') {
    const combo = d.overrideCombinations[style.overrideCombinationId];
    if (!combo) return [d, style, KEEP];
    // Pohled s vlastní kombinací přepisů pravidla stylu nevidí → pravidlo zůstane i v pohledu.
    const own = l.overrideCombinationId !== undefined && l.overrideCombinationId !== combo.id;
    if (combo.ruleIds.includes(key)) return [d, style, own ? KEEP : undefined];
    // Pravidla pohledu mají přednost před pravidly stylu → do stylu na začátek seznamu.
    const next = { ...combo, ruleIds: [key, ...combo.ruleIds] };
    return [
      { ...d, overrideCombinations: { ...d.overrideCombinations, [combo.id]: next } },
      style,
      own ? KEEP : undefined,
    ];
  }
  if (part === 'item' && l.items?.[key]) return [d, withItems(style, { [key]: { ...l.items[key] } })];
  if (part === 'category') {
    const g = l.categoryGraphics?.[key as Category];
    const cur = style.categoryGraphics[key as Category];
    return [
      d,
      g ? { ...style, categoryGraphics: { ...style.categoryGraphics, [key]: { ...cur, ...g } } } : style,
    ];
  }
  if (part === 'detail' && l.detail) return [d, { ...style, detail: l.detail }];
  if (part === 'overrideCombination' && l.overrideCombinationId)
    return [d, { ...style, overrideCombinationId: l.overrideCombinationId }];
  if (part === 'phase') {
    const phase = view.phaseFilterId === PHASE_ALL ? null : view.phaseFilterId;
    return [d, { ...style, phaseFilterId: phase }];
  }
  return [d, style];
}

/**
 * Stavy vrstev z kombinace pohledu do vlastní kombinace stylu. Styl na kombinaci pohledu neukáže: bývá to kombinace
 * jiné sady a další úprava vrstev by změnila i ji. null = není co přenést.
 */
function withLayersOf(d: DisplaySettings, style: Style, view: View): DisplaySettings | null {
  const own = d.layerCombinations[style.layerCombinationId];
  const from = view.layerCombinationId ? d.layerCombinations[view.layerCombinationId] : undefined;
  if (!own || !from) return null;
  const next = { ...own, states: from.states };
  return { ...d, layerCombinations: { ...d.layerCombinations, [own.id]: next } };
}

/**
 * Přesune vybrané úpravy pohledu do jeho stylu (Uložit do stylu…). Vrstvy a pravidla jdou do kombinace vrstev
 * a kombinace přepisů stylu – sdílí-li ji jiný styl, změní se i on (stejně jako ✎ kombinace v okně).
 */
export function entriesToStyle(display: DisplaySettings, view: View, picks: readonly Pick[]): ToStyle {
  let d = display;
  let style = display.styles[view.styleId] as Style;
  // Pravidla od posledního v pohledu, aby první pravidlo pohledu skončilo ve stylu první.
  const order = view.local.ruleIds ?? [];
  const rules = picks
    .filter((p) => p.part === 'rule')
    .sort((a, b) => order.indexOf(b.key) - order.indexOf(a.key));
  const other = picks.filter((p) => p.part !== 'rule' && p.part !== 'layerCombination');
  const ordered = [...other, ...rules];
  const moved: Pick[] = [];
  // Kombinace vrstev první: pohled pak čte kombinaci stylu a úpravy vrstev do ní jdou přesunout.
  const combo = picks.find((p) => p.part === 'layerCombination');
  const filled = combo && withLayersOf(d, style, view);
  if (filled) {
    d = filled;
    moved.push(combo);
  }
  const from = filled ? { ...view, layerCombinationId: null } : view;
  for (const p of ordered) {
    let kept: Kept | undefined;
    [d, style, kept] = moveOne(d, style, from, p);
    if (!kept) moved.push(p);
  }
  d = { ...d, styles: { ...d.styles, [style.id]: style } };
  return { display: d, view: removeEntries(view, moved) };
}
