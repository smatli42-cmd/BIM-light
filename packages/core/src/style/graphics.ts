// Funkce grafiky (základ 11): jedno místo, pevné pořadí 6 pater přepisů, vyšší patro vyhrává.
// Vrací výslednou grafiku i „proč“ (které patro a které pravidlo rozhodlo o každé vlastnosti).
// Generátory nikdy nevolí barvu, čáru ani šrafu samy. Od NZ1 zná funkce i položky kresby: `g.item('klíč')`
// vrátí hotovou čáru položky (nebo nic, když je skrytá) ze stejných šesti pater (`items/resolve.ts`).
import { phaseFilterOf } from '../view/effective.ts';
import { halftoneOrigin, subjectOfCategory } from '../view/halftone.ts';
import type { GraphicView } from '../view/types.ts';
import { matches, type ElementFacts } from './conditions.ts';
import { drawItem, type ItemKey } from './items/catalog.ts';
import { itemLine, itemSpec, itemState, type ItemLayer, type ItemState } from './items/resolve.ts';
import type { DrawItem, ItemLine, ItemValues } from './items/types.ts';
import { itemContext, itemDetail } from './items/view-items.ts';
import { LEVEL_NAMES, type Level, type Reason } from './reason.ts';
import { DEFAULT_HALFTONE, halftoneEffect } from './layer-mode.ts';
import type { DisplaySettings, EffectKey, GraphicEffect, HalftoneLook, ResolvedEffect } from './types.ts';
import { FINISH_ITEM_KEY, SURFACE_PATTERN_ITEM_KEYS } from '../hatch/draw-items.ts';
import { hatchLayerMode, type HatchLayerMode } from '../view/hatch-layers.ts';
import { applyCutHatch, applyOwnHatch, cutHatchItem, surfaceItemState } from './hatch-graphics.ts';

export { LEVEL_NAMES, type Level, type Reason } from './reason.ts';

/**
 * Grafika prvku pro generátor kresby: vlastnosti celého prvku (`effect`: výplň, šrafa, barva…) a čáry
 * položek kresby. Vzor použití v generátoru:
 *   const it = g.item('wall.above');
 *   if (it) out.push({ kind: 'line', points, closed: true, stroke: it.stroke, source });
 */
export interface ElementGraphics {
  readonly effect: ResolvedEffect;
  /** Čára a volby položky kresby; null = položka (nebo celý prvek) je skrytá. */
  item(key: ItemKey): ItemLine | null;
  /** Grafika řezané části téhož prvku (pravidla s podmínkou `part`); čte se přes `cutGraphics`. */
  cut?(): ElementGraphics;
}

/** Grafika pro řezanou část prvku – generátor ji bere pro vše, co leží v rovině řezu (výplň, šrafa, obrys). */
export const cutGraphics = (g: ElementGraphics): ElementGraphics => g.cut?.() ?? g;

export interface GraphicsResult extends ElementGraphics {
  readonly why: Readonly<Record<EffectKey, Reason>>;
  /** Hodnoty položky u tohoto prvku s důvodem každé vlastnosti (info box, dotaz element.graphics). */
  itemState(key: ItemKey): ItemState;
  cut(): GraphicsResult;
}

interface Layer {
  readonly level: Level;
  readonly source: string;
  readonly effect?: GraphicEffect | undefined;
  /** Hodnoty položek mimo efekt (styl, místní úprava pohledu); jinak `effect.items`. */
  readonly items?: ItemValues | undefined;
  /** Šedá z vrstvy: efekt se spočítá z dosavadní grafiky (prolnutí s bílou). */
  readonly halftone?: HalftoneLook | undefined;
}

/** Pravidla ze seznamu, která na prvek platí; první v seznamu má přednost. */
function ruleLayers(
  display: DisplaySettings,
  ruleIds: readonly string[] | undefined,
  facts: ElementFacts,
  prefix = '',
): Layer[] {
  const out: Layer[] = [];
  for (const id of [...(ruleIds ?? [])].reverse()) {
    const rule = display.rules[id];
    if (!rule || rule.disabled) continue;
    if (rule.conditions.every((c) => matches(c, facts)))
      out.push({ level: 3, source: prefix + rule.name, effect: rule.effect });
  }
  return out;
}

/** Rozlišuje některé pravidlo pohledu řezanou část? Když ne, počítá se grafika prvku jen jednou. */
function asksPart(display: DisplaySettings, view: GraphicView): boolean {
  const combo = view.local.overrideCombinationId ?? display.styles[view.styleId]?.overrideCombinationId ?? '';
  const ids = [combo, phaseFilterOf(display, view) ?? ''].flatMap((id) => comboRules(display, id) ?? []);
  return [...ids, ...(view.local.ruleIds ?? [])].some((id) =>
    display.rules[id]?.conditions.some((c) => c.property === 'part'),
  );
}

const comboRules = (display: DisplaySettings, comboId: string): readonly string[] | undefined =>
  display.overrideCombinations[comboId]?.ruleIds;

/**
 * Šedá ze stavu vrstvy (H1b): z kombinace vrstev stylu na patře stylu, z místní úpravy na patře pohledu.
 * Vrací [patro stylu, patro pohledu] – jedno z nich prázdné.
 */
function halftoneLayers(
  display: DisplaySettings,
  view: GraphicView,
  facts: ElementFacts,
): [Layer[], Layer[]] {
  const subject = facts.layer ?? subjectOfCategory(facts.category);
  const origin = halftoneOrigin(display, view, subject, facts.annotationLayerId);
  if (!origin) return [[], []];
  const look = display.styles[view.styleId]?.halftone ?? DEFAULT_HALFTONE;
  const where = origin.local ? 'úprava pohledu' : 'kombinace vrstev sady';
  const layer: Layer = {
    level: origin.local ? 4 : 2,
    source: `vrstva ${origin.layer.name} – šedá (${where})`,
    halftone: look,
  };
  return origin.local ? [[], [layer]] : [[layer], []];
}

/** Všechna patra od nejnižšího po nejvyšší. */
function layersFor(display: DisplaySettings, view: GraphicView, facts: ElementFacts): Layer[] {
  const style = display.styles[view.styleId];
  const cat = facts.category;
  const comboId = view.local.overrideCombinationId ?? style?.overrideCombinationId ?? '';
  const items = itemContext(display, view);
  const [styleGrey, viewGrey] = halftoneLayers(display, view, facts);
  return [
    { level: 1, source: `kategorie ${cat}`, effect: display.categoryGraphics[cat] },
    { level: 1, source: facts.layerDefaultSource ?? 'hladina', effect: facts.layerDefault },
    { level: 1, source: facts.ownDefaultSource ?? 'kategorie místnosti', effect: facts.ownDefault },
    items.styleLayer,
    { level: 2, source: `sada ${style?.name ?? '?'}`, effect: style?.categoryGraphics[cat] },
    ...styleGrey,
    ...ruleLayers(display, comboRules(display, comboId), facts),
    // Pravidla jen pro tento pohled mají přednost před kombinací stylu (návrh šablon a pohledů 3.1).
    ...ruleLayers(display, view.local.ruleIds, facts, `pravidlo pohledu ${view.name}: `),
    // Filtr rekonstrukce (fáze) má přednost před grafickými přepisy, oba jsou patro pravidel.
    ...ruleLayers(display, comboRules(display, phaseFilterOf(display, view) ?? ''), facts),
    ...viewGrey,
    { level: 4, source: 'vzdálená oblast řezu', effect: facts.zoneEffect },
    items.viewLayer,
    { level: 4, source: `pohled ${view.name}`, effect: view.local.categoryGraphics?.[cat] },
    { level: 5, source: 'přepis prvku', effect: facts.graphicOverride },
    { level: 6, source: `přepis prvku v pohledu ${view.name}`, effect: view.elementOverrides[facts.id] },
  ];
}

const itemLayers = (layers: readonly Layer[]): ItemLayer[] =>
  layers.map((l) => ({
    level: l.level,
    levelName: LEVEL_NAMES[l.level],
    source: l.source,
    items: l.items ?? l.effect?.items,
  }));

/** Výsledná grafika prvku v pohledu a důvod pro každou vlastnost. */
export function resolveGraphics(
  display: DisplaySettings,
  view: GraphicView,
  facts: ElementFacts,
): GraphicsResult {
  const values: Record<string, unknown> = { ...display.baseGraphics };
  const base: Reason = { level: 1, levelName: LEVEL_NAMES[1], source: 'výchozí grafika projektu' };
  const reasons: Record<string, Reason> = Object.fromEntries(Object.keys(values).map((k) => [k, base]));
  const layers = layersFor(display, view, facts);
  for (const layer of layers) {
    const effect = layer.halftone ? halftoneEffect(values, layer.halftone) : layer.effect;
    for (const [key, value] of Object.entries(effect ?? {})) {
      if (value === undefined || !(key in values)) continue;
      values[key] = value;
      reasons[key] = { level: layer.level, levelName: LEVEL_NAMES[layer.level], source: layer.source };
    }
  }
  const effect = values as ResolvedEffect;
  const ctx = itemContext(display, view);
  let forItems: ItemLayer[] | null = null;
  const plain = (key: ItemKey): ItemState => {
    forItems ??= itemLayers(layers);
    const why = reasons as GraphicsResult['why'];
    const def = drawItem(key) as DrawItem;
    return itemState(itemSpec(def, itemDetail(ctx, def), forItems, ctx.meaning, ctx.paper), effect, why);
  };
  const look = display.styles[view.styleId]?.halftone ?? DEFAULT_HALFTONE;
  const cutLayer = () => hatchLayerMode(display, view, 'cut');
  applyOwnHatch(values, reasons, cutHatchItem(facts.category), plain);
  applyCutHatch(values, reasons, () => plain('hatch.cut'), cutLayer, look);
  const why = reasons as GraphicsResult['why'];
  // Hlavní položka a vrstva povrchových šraf jednou na prvek (líně – většina prvků povrchovou šrafu nemá).
  let surface: { master: ItemState; layer: HatchLayerMode | null } | null = null;
  const state = (key: ItemKey): ItemState => {
    if (key === FINISH_ITEM_KEY) {
      const own = plain(key);
      return surfaceItemState(own, own, hatchLayerMode(display, view, 'finish'), look);
    }
    if (!SURFACE_PATTERN_ITEM_KEYS.has(key)) return plain(key);
    surface ??= { master: plain('hatch.surface'), layer: hatchLayerMode(display, view, 'surface') };
    return surfaceItemState(plain(key), surface.master, surface.layer, look);
  };
  let cut: GraphicsResult | null = null;
  const result: GraphicsResult = {
    effect,
    why,
    itemState: state,
    item: (key) => itemLine(state(key)),
    cut: () =>
      (cut ??=
        facts.part === 'cut' || !asksPart(display, view)
          ? result
          : resolveGraphics(display, view, { ...facts, part: 'cut' })),
  };
  return result;
}
