// Skrýt kategorii prvku (navrh-hladiny-kategorie 4.7, Revit Hide in View › Category): kategorie = vrstva stromu.
// Žádný druhý mechanismus: v pohledu je to místní stav vrstvy (jako panel Vrstvy), v sadě stav v její kombinaci
// vrstev. Tady jen: které vrstvy patří vybraným prvkům, které skrytá kategorie schovává a co ji skrývá.
import { sameTypeIds } from '../furniture/type-marks.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { rulesFor } from '../rules/cross-rules.ts';
import { allItems, itemOf, type ModelItem } from '../rules/items.ts';
import { layerPath } from '../style/layer-tree.ts';
import { comboLayerState, layerState } from './effective.ts';
import { treeLayerIdOf } from './item-layer.ts';
import { layerCounts } from './layer-counts.ts';
import type { GraphicView } from './types.ts';

/** `leaf` = nejužší kategorie prvku (Stěny), `parent` = o patro výš (Stěny a sloupy). */
export type CategoryLevel = 'leaf' | 'parent';
export const CATEGORY_LEVELS: readonly CategoryLevel[] = ['leaf', 'parent'];

/** Vrstvy stromu, do kterých prvky patří (bez dvojic); kořen nad sebou nic nemá, zůstane sám. */
export function categoryLayers(m: Model, ids: readonly Id[], level: CategoryLevel = 'leaf'): Id[] {
  const own = ids.map((id) => treeLayerIdOf(m, id)).filter((id): id is Id => !!id);
  const at = level === 'leaf' ? own : own.map((id) => layerPath(m.display, id)[1]?.id ?? id);
  return [...new Set(at)];
}

const typeIdOf = (it: ModelItem): Id | null =>
  rulesFor(it.kind).typePart ? ((it.record as { typeId?: Id }).typeId ?? null) : null;

/** Prvky i se všemi stejného typu v projektu (skříně: stejné kusy); prvek bez typu zůstane sám. */
export function withSameType(m: Model, ids: readonly Id[]): Id[] {
  const keys = new Set<string>();
  const out = new Set(ids);
  for (const it of ids.map((id) => itemOf(m, id))) {
    if (!it) continue;
    if (it.kind === 'cabinet') sameTypeIds(m, it.id).forEach((id) => out.add(id));
    const type = typeIdOf(it);
    if (type) keys.add(`${it.kind}:${type}`);
  }
  if (keys.size)
    for (const it of allItems(m)) if (keys.has(`${it.kind}:${typeIdOf(it) ?? ''}`)) out.add(it.id);
  return [...out];
}

/** Co kategorii skrývá: úprava pohledu, sada, nebo vlastní kombinace vrstev pohledu. */
export type CategoryHiddenBy = 'view' | 'set' | 'combination';

export interface HiddenCategory {
  readonly layerId: Id;
  readonly name: string;
  readonly by: CategoryHiddenBy;
  /** Kolik prvků tu kvůli ní chybí (půdorys a výkres obkladu: jen jeho podlaží). */
  readonly count: number;
}

/** Skrývá vrstvu pohled sám, sada, nebo jeho vlastní kombinace? null = neskrývá ji nic. */
export function categoryHiddenBy(m: Model, view: GraphicView, layerId: Id): CategoryHiddenBy | null {
  const d = m.display;
  if (layerState(d, view, layerId).visible) return null;
  if (comboLayerState(d, view, layerId).visible) return 'view';
  const own = view.layerCombinationId;
  return own && d.layerCombinations[own] && own !== d.styles[view.styleId]?.layerCombinationId
    ? 'combination'
    : 'set';
}

/**
 * Kategorie, kvůli kterým v pohledu něco chybí: nejvyšší skryté uzly stromu, do kterých nějaký prvek patří. Prázdné
 * kategorie a skupiny anotací (druhá osa, panel Vrstvy) v seznamu nejsou.
 */
export function hiddenCategories(
  m: Model,
  view: GraphicView & { readonly storeyId?: Id; readonly roomId?: Id },
): HiddenCategory[] {
  const storey = view.storeyId ?? m.rooms[view.roomId ?? '']?.storeyId ?? null;
  const counts = layerCounts(m, storey);
  return Object.values(m.display.layers).flatMap((l) => {
    const count = counts.get(l.id) ?? 0;
    const by = l.kind === 'category' && count > 0 ? categoryHiddenBy(m, view, l.id) : null;
    const parents = layerPath(m.display, l.id).slice(1);
    if (!by || parents.some((p) => !layerState(m.display, view, p.id).visible)) return [];
    return [{ layerId: l.id, name: l.name, by, count }];
  });
}
