// Výčet úprav uloženého pohledu oproti stylu (návrh šablon a pohledů 3.3, dotaz view.diff, štítek „upraveno“).
// Úprava = jedna položka (vrstva, podrobnost, kombinace přepisů, kategorie, položka kresby, pravidlo pohledu,
// kombinace vrstev, filtr rekonstrukce). Hodnota shodná se stylem se nepočítá: každá úprava v seznamu něco mění.
// Přepisy prvků v pohledu a skryté prvky sem nepatří (vztah k prvku, ne ke stylu – Rozhodl Code SP2).
import type { Id } from '../ids/index.ts';
import type { Category } from '../model/categories.ts';
import { drawItem } from '../style/items/catalog.ts';
import { DETAIL_NAMES } from '../style/items/resolve.ts';
import type { ItemValue } from '../style/items/types.ts';
import type { DisplaySettings, LayerState } from '../style/types.ts';
import { comboLayerState, layerCombinationOf, layerForCategory, PHASE_ALL } from './effective.ts';
import type { GraphicView } from './types.ts';

export type ViewDiffPart =
  'layer' | 'layerCombination' | 'detail' | 'overrideCombination' | 'category' | 'item' | 'rule' | 'phase';

export const VIEW_DIFF_PARTS: readonly ViewDiffPart[] = [
  'layer',
  'layerCombination',
  'detail',
  'overrideCombination',
  'category',
  'item',
  'rule',
  'phase',
];

/** Jedna úprava pohledu. `id` = „část:klíč“ (pro vrácení, přenos a uložení do stylu). */
export interface ViewDiffEntry {
  readonly id: string;
  readonly part: ViewDiffPart;
  readonly key: string;
  /** Skupina ve výčtu („Vrstvy“, „Položky“…). */
  readonly group: string;
  /** Co se liší, česky („Nábytek skryto“). */
  readonly label: string;
  /** Cesta v okně Nastavení zobrazení nebo panelu, kde se úprava mění. */
  readonly path: string;
}

const entry = (
  part: ViewDiffPart,
  key: string,
  group: string,
  label: string,
  path: string,
): ViewDiffEntry => ({
  id: `${part}:${key}`,
  part,
  key,
  group,
  label,
  path,
});

const stateText = (s: LayerState): string =>
  `${s.visible ? (s.halftone ? 'šedě' : 'vidět') : 'skryto'}${s.locked ? ', zamčeno' : ''}`;

function layerEntries(display: DisplaySettings, view: GraphicView): ViewDiffEntry[] {
  const out: ViewDiffEntry[] = [];
  for (const [id, st] of Object.entries(view.local.layerStates ?? {})) {
    const base = comboLayerState(display, view, id);
    if (base.visible === st.visible && base.locked === st.locked && !base.halftone === !st.halftone) continue;
    const name = display.layers[id]?.name ?? id;
    out.push(entry('layer', id, 'Vrstvy', `${name} ${stateText(st)}`, `Vrstvy › ${name}`));
  }
  return out;
}

const ITEM_PROPS: Readonly<Record<string, string>> = {
  visible: 'vidět',
  line: 'význam čáry',
  pen: 'pero',
  lineType: 'typ čáry',
  color: 'barva',
  options: 'volby',
};

function itemText(v: ItemValue): string {
  return Object.entries(v)
    .map(([k, val]) =>
      k === 'visible' ? (val ? 'kreslit' : 'skryto') : `${ITEM_PROPS[k] ?? k} ${JSON.stringify(val)}`,
    )
    .join(', ');
}

function itemEntries(view: GraphicView): ViewDiffEntry[] {
  return Object.entries(view.local.items ?? {}).map(([key, v]) => {
    const def = drawItem(key);
    const name = def ? `${def.group} › ${def.label}` : key;
    return entry('item', key, 'Položky', `${name}: ${itemText(v)}`, `Nastavení zobrazení › ${name}`);
  });
}

function categoryEntries(display: DisplaySettings, view: GraphicView): ViewDiffEntry[] {
  return Object.keys(view.local.categoryGraphics ?? {}).map((cat) => {
    const name = layerForCategory(display, cat as Category)?.name ?? cat;
    return entry('category', cat, 'Grafika kategorií', `${name}: vlastní grafika`, `Grafika › ${name}`);
  });
}

function ruleEntries(display: DisplaySettings, view: GraphicView): ViewDiffEntry[] {
  return (view.local.ruleIds ?? []).map((id) => {
    const name = display.rules[id]?.name ?? id;
    return entry('rule', id, 'Pravidla pohledu', name, `Pravidla pohledu › ${name}`);
  });
}

/** Úpravy celého pohledu (kombinace vrstev, podrobnost, kombinace přepisů, filtr rekonstrukce) – jen když se liší od stylu. */
function wholeViewEntries(display: DisplaySettings, view: GraphicView): ViewDiffEntry[] {
  const style = display.styles[view.styleId];
  const out: ViewDiffEntry[] = [];
  const { detail, overrideCombinationId: combo } = view.local;
  // Kombinace vrstev je vlastnost pohledu, ne místní úprava: jiná než v sadě přesto mění, co je vidět.
  const layers = layerCombinationOf(display, view);
  if (view.layerCombinationId && layers && layers.id !== style?.layerCombinationId)
    out.push(
      entry(
        'layerCombination',
        'layers',
        'Pohled',
        `Kombinace vrstev ${layers.name}`,
        'Vrstvy a kóty › Vrstvy',
      ),
    );
  if (detail !== undefined && detail !== style?.detail)
    out.push(
      entry('detail', 'detail', 'Pohled', `Podrobnost ${DETAIL_NAMES[detail]}`, 'Pohled › Podrobnost'),
    );
  if (combo !== undefined && combo !== style?.overrideCombinationId) {
    const name = display.overrideCombinations[combo]?.name ?? combo;
    out.push(
      entry('overrideCombination', 'combo', 'Pohled', `Kombinace přepisů ${name}`, 'Pohled › Přepisy'),
    );
  }
  const phase = view.phaseFilterId;
  const stylePhase = style?.phaseFilterId ?? null;
  const effective = phase === PHASE_ALL ? null : phase;
  if (phase !== null && effective !== stylePhase) {
    const name = effective ? (display.overrideCombinations[effective]?.name ?? effective) : 'Vše';
    out.push(entry('phase', 'phase', 'Pohled', `Filtr rekonstrukce ${name}`, 'Pohled › Filtr rekonstrukce'));
  }
  return out;
}

/** Úpravy pohledu proti stylu v pořadí výčtu (štítek „upraveno oproti stylu (N)“). */
export function viewDiff(display: DisplaySettings, view: GraphicView): ViewDiffEntry[] {
  return [
    ...layerEntries(display, view),
    ...itemEntries(view),
    ...ruleEntries(display, view),
    ...categoryEntries(display, view),
    ...wholeViewEntries(display, view),
  ];
}

/** Rozloží „část:klíč“; neznámá část = null. */
export function parseDiffId(id: string): { part: ViewDiffPart; key: Id } | null {
  const i = id.indexOf(':');
  const part = id.slice(0, i) as ViewDiffPart;
  return i > 0 && VIEW_DIFF_PARTS.includes(part) ? { part, key: id.slice(i + 1) } : null;
}
