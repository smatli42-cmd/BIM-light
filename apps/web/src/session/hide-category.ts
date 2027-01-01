// Skrýt celou kategorii nebo všechny prvky stejného typu (navrh-hladiny-kategorie 4.7, Revit Hide in View ›
// Category): co jde z výběru skrýt v okně a v jeho sadě, co je skryté a jak to vrátit. Jen příkazy jádra.
import {
  categoryLayers,
  hiddenCategories,
  itemOf,
  rulesFor,
  withSameType,
  type CategoryLevel,
  type HiddenCategory,
  type Id,
} from '@bim-light/core';
import { hideInSet, hideInView, setHidden } from './hidden.ts';
import type { Session } from './session.ts';
import { selectedElements } from './temporary.ts';
import { windowSet, type WindowSet } from './window-set.ts';

export interface HideChoice {
  /** Klíč volby pro testy: only, type, leaf, parent. */
  readonly key: 'only' | 'type' | CategoryLevel;
  readonly label: string;
  readonly inView: () => boolean;
  readonly inSet: () => boolean;
}

const layerNames = (s: Session, ids: readonly Id[]): string =>
  ids.map((id) => s.model.display.layers[id]?.name ?? '').join(', ');

/** Název typu vybraných prvků; různé typy nebo prvek bez typu = bez názvu. */
function typeName(s: Session, ids: readonly Id[]): string {
  const names = new Set(
    ids.map((id) => {
      const it = itemOf(s.model, id);
      const part = it && rulesFor(it.kind).typePart;
      const typeId = (it?.record as { typeId?: Id } | undefined)?.typeId ?? '';
      return part ? ((s.model[part] as Record<Id, { name?: string }>)[typeId]?.name ?? '') : '';
    }),
  );
  return names.size === 1 ? ([...names][0] ?? '') : '';
}

function runCategory(s: Session, ws: WindowSet, level: CategoryLevel, where: 'view' | 'set'): boolean {
  const p = { viewId: ws.view.id, elementIds: selectedElements(s), level };
  const ok =
    where === 'view'
      ? s.run('view.hideCategoryOf', p).ok
      : s.run('style.hideCategoryOf', { ...p, styleId: ws.view.styleId }).ok;
  if (ok) s.selection.clear();
  return ok;
}

function categoryChoices(s: Session, ws: WindowSet, ids: readonly Id[]): HideChoice[] {
  const leaf = categoryLayers(s.model, ids);
  const parent = categoryLayers(s.model, ids, 'parent');
  const choice = (key: CategoryLevel, layers: readonly Id[]): HideChoice => ({
    key,
    label: `${layers.length > 1 ? 'Kategorie' : 'Kategorii'} ${layerNames(s, layers)}`,
    inView: () => runCategory(s, ws, key, 'view'),
    inSet: () => runCategory(s, ws, key, 'set'),
  });
  const higher = parent.some((id) => !leaf.includes(id));
  return [...(leaf.length ? [choice('leaf', leaf)] : []), ...(higher ? [choice('parent', parent)] : [])];
}

/** Co jde z výběru skrýt v okně a v jeho sadě; výkres obkladu umí jen kategorie (prvky v něm skrýt nejde). */
export function hideChoices(s: Session): HideChoice[] {
  const ws = windowSet(s);
  const ids = selectedElements(s);
  if (!ws || !ids.length) return [];
  const categories = categoryChoices(s, ws, ids);
  if (ws.kind === 'roomElevation') return categories;
  const only: HideChoice = {
    key: 'only',
    label: ids.length > 1 ? `Jen vybrané (${ids.length})` : 'Jen vybraný prvek',
    inView: () => hideInView(s),
    inSet: () => hideInSet(s),
  };
  const name = typeName(s, ids);
  const type: HideChoice = {
    key: 'type',
    label: name ? `Všechny typu ${name}` : 'Všechny stejného typu',
    inView: () => hideInView(s, undefined, true),
    inSet: () => hideInSet(s, true),
  };
  const more = withSameType(s.model, ids).length > ids.length;
  return [only, ...(more ? [type] : []), ...categories];
}

export interface HiddenCategoryRow extends HiddenCategory {
  /** Kdo ji skrývá, do seznamu („v pohledu“, „v sadě Studie“). */
  readonly where: string;
  /** Co udělá Odkrýt. */
  readonly hint: string;
  readonly unhide: () => boolean;
}

/** Skryté kategorie okna a jak každou vrátit tam, kde je skrytá. */
export function hiddenCategoryRows(s: Session): HiddenCategoryRow[] {
  const ws = windowSet(s);
  if (!ws) return [];
  const { view } = ws;
  const set = s.model.display.styles[view.styleId]?.name ?? '';
  const here = (c: HiddenCategory) => () =>
    s.run('view.unhideCategories', { viewId: view.id, layerIds: [c.layerId] }).ok;
  return hiddenCategories(s.model, view).map((c): HiddenCategoryRow => {
    if (c.by === 'view')
      return { ...c, where: 'v pohledu', hint: 'Ukázat kategorii v tomto pohledu', unhide: here(c) };
    if (c.by === 'combination') {
      const name = s.model.display.layerCombinations[view.layerCombinationId ?? '']?.name ?? '';
      return {
        ...c,
        where: `kombinace vrstev ${name}`,
        hint: 'Ukázat kategorii jen v tomto pohledu; kombinace vrstev se nezmění',
        unhide: here(c),
      };
    }
    return {
      ...c,
      where: `v sadě ${set}`,
      hint: `Ukázat kategorii ve všech pohledech se sadou ${set}`,
      unhide: () => s.run('style.unhideCategories', { styleId: view.styleId, layerIds: [c.layerId] }).ok,
    };
  });
}

/** Jméno sady okna pro nadpis nabídky. */
export const hideSetName = (s: Session): string => {
  const ws = windowSet(s);
  return setHidden(s)?.name ?? (ws && s.model.display.styles[ws.view.styleId]?.name) ?? '';
};
