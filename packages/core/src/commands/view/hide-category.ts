// Skrýt kategorii vybraného prvku v pohledu nebo v sadě a zpět (navrh-hladiny-kategorie 4.7 a 4.8, Revit Hide in
// View › Category). Zapisuje jen stavy vrstev: v pohledu místní úpravu, v sadě její kombinaci vrstev – totéž, co
// ikona oka v panelu Vrstvy.
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { putView, setDisplay } from '../../model/update.ts';
import { patchLayerState } from '../../style/layer-mode.ts';
import { comboLayerState, layerState } from '../../view/effective.ts';
import {
  CATEGORY_LEVELS,
  categoryHiddenBy,
  categoryLayers,
  hiddenCategories,
  type CategoryLevel,
} from '../../view/hidden-category.ts';
import type { LayerStatesPatch } from '../../view/layer-panel.ts';
import type { GraphicView } from '../../view/types.ts';
import { editableViewOf, styleOf, viewOf } from '../lookup.ts';
import { S } from '../schema.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import { withLayerStates } from './layer-states.ts';

const VIEW_ID = { ...S.id, description: 'id půdorysu, řezu, 3D pohledu nebo výkresu obkladu' };
const STYLE_ID = { ...S.id, description: 'id sady (stylu) – style.summary' };
const ELEMENT_IDS = {
  type: 'array',
  items: S.id,
  description: 'prvky nebo anotace, jejichž kategorie se skryje',
} as const;
const LAYER_IDS = {
  type: 'array',
  items: S.id,
  description: 'skryté kategorie (view.hidden › categories › layerId)',
} as const;
const LEVEL = S.enumOf(
  CATEGORY_LEVELS,
  'leaf = nejužší kategorie prvku (Stěny, výchozí); parent = o patro výš (Stěny a sloupy)',
);

type AnyView = GraphicView & { readonly id: Id; readonly storeyId?: Id };

/** Pohled libovolného druhu a jeho zápis; zamčený půdorys zápis odmítne. */
function anyView(m: Model, id: Id): { view: AnyView; put: (v: AnyView) => Model } {
  for (const k of ['sections', 'views3d', 'roomElevations'] as const) {
    const view = m[k][id];
    if (view) return { view, put: (v) => ({ ...m, [k]: { ...m[k], [id]: v } }) };
  }
  return {
    view: viewOf(m, id),
    put: (v) => putView(m, { ...editableViewOf(m, id), local: v.local }),
  };
}

function layersFor(m: Model, ids: readonly Id[], level?: CategoryLevel): Id[] {
  const layers = categoryLayers(m, ids, level);
  return layers.length
    ? layers
    : fail('invalid', 'Žádný ze zadaných prvků nepatří do kategorie, kterou jde skrýt');
}

/** Jen viditelnost (ne `mode`): šedá vrstva je po odkrytí zase šedá. */
const HIDE = { visible: false } as const;
const hideAll = (ids: readonly Id[]): LayerStatesPatch => Object.fromEntries(ids.map((id) => [id, HIDE]));

export const viewHideCategoryOf = defineCommand<{ viewId: Id; elementIds: Id[]; level?: CategoryLevel }>({
  name: 'view.hideCategoryOf',
  label: 'Skrýt kategorii v pohledu',
  description:
    'Skryje v pohledu celou kategorii zadaných prvků (Revit Skrýt v pohledu › Kategorie), i prvky přidané později. ' +
    'Je to místní úprava vrstvy jako view.setLayerStates. Pro celou sadu: style.hideCategoryOf; jen prvky: ' +
    'view.hideElements. Zpět: view.unhideCategories; co je skryté: view.hidden › categories.',
  group: 'Zobrazení',
  params: S.object({ viewId: VIEW_ID, elementIds: ELEMENT_IDS, level: LEVEL }, ['viewId', 'elementIds']),
  run(model, p) {
    const { view, put } = anyView(model, p.viewId);
    const ids = layersFor(model, p.elementIds, p.level);
    const shown = ids.filter((id) => layerState(model.display, view, id).visible);
    if (!shown.length) fail('invalid', 'Kategorie už je v pohledu skrytá');
    return { model: put(withLayerStates(model.display, view, hideAll(shown))) };
  },
});

export const viewUnhideCategories = defineCommand<{ viewId: Id; layerIds?: Id[] }>({
  name: 'view.unhideCategories',
  label: 'Odkrýt kategorie v pohledu',
  description:
    'Ukáže v pohledu skryté kategorie. Bez layerIds všechny, které skryl pohled sám. Zadanou kategorii skrytou sadou ' +
    'nebo kombinací vrstev ukáže jen v tomto pohledu; v celé sadě: style.unhideCategories.',
  group: 'Zobrazení',
  params: S.object({ viewId: VIEW_ID, layerIds: LAYER_IDS }, ['viewId']),
  run(model, p) {
    const d = model.display;
    const { view, put } = anyView(model, p.viewId);
    const own = () => hiddenCategories(model, view).filter((c) => c.by === 'view');
    const ids = p.layerIds ?? own().map((c) => c.layerId);
    const hidden = ids.filter((id) => categoryHiddenBy(model, view, id));
    if (!hidden.length) fail('invalid', 'Žádná ze zadaných kategorií není v pohledu skrytá');
    // Je-li pak stav stejný jako v kombinaci, místní úprava zmizí (pohled je zase podle sady).
    const patch = hidden.map((id) => {
      const next = patchLayerState(layerState(d, view, id), { visible: true });
      const base = comboLayerState(d, view, id);
      const same = base.visible && base.locked === next.locked && !base.halftone === !next.halftone;
      return [id, same ? null : { visible: true }];
    });
    return { model: put(withLayerStates(d, view, Object.fromEntries(patch))) };
  },
});

const VIEW_PARTS = ['views', 'sections', 'views3d', 'roomElevations'] as const;
const viewsOf = (m: Model): AnyView[] => VIEW_PARTS.flatMap((k) => Object.values<AnyView>(m[k]));

/** Pohledy sady, které mají její dosavadní kombinaci zvolenou výslovně, přejdou na novou s ní. */
function followSet(m: Model, styleId: Id, from: Id, to: Id): Model {
  const moved = (v: AnyView) => v.styleId === styleId && v.layerCombinationId === from;
  const part = (k: (typeof VIEW_PARTS)[number]) =>
    Object.fromEntries(
      Object.entries<AnyView>(m[k]).map(([id, v]) => [id, moved(v) ? { ...v, layerCombinationId: to } : v]),
    );
  const touched = VIEW_PARTS.filter((k) => Object.values<AnyView>(m[k]).some(moved));
  return { ...m, ...Object.fromEntries(touched.map((k) => [k, part(k)])) };
}

/** Kombinace vrstev jen této sady: sdílenou s jinou sadou nebo pohledem jiné sady nejdřív zkopíruje. */
function ownCombination(m: Model, styleId: Id, ctx: CommandContext): { model: Model; comboId: Id } {
  const d = m.display;
  const style = styleOf(m, styleId);
  const combo =
    d.layerCombinations[style.layerCombinationId] ?? fail('not-found', 'Sada nemá kombinaci vrstev');
  const shared =
    Object.values(d.styles).some((s) => s.id !== styleId && s.layerCombinationId === combo.id) ||
    viewsOf(m).some((v) => v.styleId !== styleId && v.layerCombinationId === combo.id);
  if (!shared) return { model: m, comboId: combo.id };
  const taken = new Set(Object.values(d.layerCombinations).map((c) => c.name));
  let name = style.name;
  for (let n = 2; taken.has(name); n++) name = `${style.name} (${n})`;
  const id = ctx.newId();
  const layerCombinations = { ...d.layerCombinations, [id]: { ...combo, id, name } };
  const styles = { ...d.styles, [styleId]: { ...style, layerCombinationId: id } };
  const next = setDisplay(m, { ...d, layerCombinations, styles });
  return { model: followSet(next, styleId, combo.id, id), comboId: id };
}

/** Nastaví vrstvám kombinace sady, jestli jsou vidět. */
function setInSet(m: Model, styleId: Id, ids: readonly Id[], visible: boolean, ctx: CommandContext): Model {
  const { model, comboId } = ownCombination(m, styleId, ctx);
  const d = model.display;
  const combo = d.layerCombinations[comboId];
  if (!combo) return model;
  const states = { ...combo.states };
  for (const id of ids)
    states[id] = patchLayerState(states[id] ?? { visible: true, locked: false }, { visible });
  return setDisplay(model, {
    ...d,
    layerCombinations: { ...d.layerCombinations, [comboId]: { ...combo, states } },
  });
}

const setHides = (m: Model, styleId: Id, layerId: Id): boolean =>
  m.display.layerCombinations[styleOf(m, styleId).layerCombinationId]?.states[layerId]?.visible === false;

interface SetHideParams {
  styleId: Id;
  elementIds: Id[];
  level?: CategoryLevel;
  viewId?: Id;
}

export const styleHideCategoryOf = defineCommand<SetHideParams>({
  name: 'style.hideCategoryOf',
  label: 'Skrýt kategorii v sadě',
  description:
    'Skryje celou kategorii zadaných prvků v sadě zobrazení: ve všech jejích půdorysech, řezech, 3D i výkresech ' +
    'obkladu, i v nových. Zapíše ji do kombinace vrstev sady (sdílenou s jinou sadou předtím zkopíruje); pohled ' +
    's vlastní kombinací nebo úpravou vrstvy se řídí tou. viewId = pohled, ze kterého se skrývá: kategorie v něm zmizí ' +
    'vždy. Zpět: style.unhideCategories.',
  group: 'Zobrazení',
  params: S.object({ styleId: STYLE_ID, elementIds: ELEMENT_IDS, level: LEVEL, viewId: VIEW_ID }, [
    'styleId',
    'elementIds',
  ]),
  run(model, p, ctx) {
    const { id: styleId } = styleOf(model, p.styleId);
    const ids = layersFor(model, p.elementIds, p.level);
    const shown = ids.filter((id) => !setHides(model, styleId, id));
    const m = shown.length ? setInSet(model, styleId, shown, false, ctx) : model;
    const out = p.viewId ? hiddenHere(m, p.viewId, ids) : m;
    if (out === model) fail('invalid', 'Kategorie už je v sadě skrytá');
    return { model: out };
  },
});

/** V pohledu, kde by kategorie zůstala vidět (vlastní kombinace nebo úprava vrstvy), ji skryje i místně. */
function hiddenHere(m: Model, viewId: Id, ids: readonly Id[]): Model {
  const { view, put } = anyView(m, viewId);
  const left = ids.filter((id) => layerState(m.display, view, id).visible);
  if (!left.length) return m;
  // Úprava „vidět“ nad kombinací, která kategorii skrývá, se jen zruší.
  const patch = left.map((id) => [id, comboLayerState(m.display, view, id).visible ? HIDE : null]);
  return put(withLayerStates(m.display, view, Object.fromEntries(patch)));
}

export const styleUnhideCategories = defineCommand<{ styleId: Id; layerIds: Id[] }>({
  name: 'style.unhideCategories',
  label: 'Odkrýt kategorie v sadě',
  description:
    'Ukáže kategorie, které skrývá sada zobrazení (view.hidden › categories s by: set), ve všech jejích pohledech. ' +
    'Kategorie skrytá navíc v pohledu samém tam zůstane skrytá (view.unhideCategories).',
  group: 'Zobrazení',
  params: S.object({ styleId: STYLE_ID, layerIds: LAYER_IDS }, ['styleId', 'layerIds']),
  run(model, p, ctx) {
    const { id } = styleOf(model, p.styleId);
    const hidden = p.layerIds.filter((x) => setHides(model, id, x));
    if (!hidden.length) fail('invalid', 'Žádnou ze zadaných kategorií sada neskrývá');
    return { model: setInSet(model, id, hidden, true, ctx) };
  },
});

export const HIDE_CATEGORY_COMMANDS = [
  viewHideCategoryOf,
  viewUnhideCategories,
  styleHideCategoryOf,
  styleUnhideCategories,
] as const;
