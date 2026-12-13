// Kombinace vrstev nezávislé na stylech (H1b, pokyn uživatele 2026-12-13 – jako Archicad): libovolně mnoho
// pojmenovaných stavů vrstev. Pohled si pamatuje svou kombinaci (pohled = styl + kombinace), styl nese jen
// výchozí. Uložit / přepsat kombinaci nikdy nezaloží ani nezmění styl v horní liště.
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { putView, setDisplay } from '../../model/update.ts';
import type { DisplaySettings, LayerCombination, LayerState } from '../../style/types.ts';
import { layerState } from '../../view/effective.ts';
import type { GraphicView, View } from '../../view/types.ts';
import type { View3d } from '../../view-3d/types.ts';
import { putView3d } from '../view-3d/view-3d.ts';
import { editableViewOf } from '../lookup.ts';
import { dropComboRefs } from './combo-refs.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

const comboOf = (m: Model, id: Id): LayerCombination =>
  m.display.layerCombinations[id] ?? fail('not-found', `Kombinace vrstev ${id} neexistuje`);

/** Název kombinace: neprázdný a jedinečný (balíček zobrazení páruje kombinace podle názvu). */
function comboName(d: DisplaySettings, raw: string, exceptId?: Id): string {
  const name = raw.trim();
  if (!name) fail('invalid', 'Kombinace vrstev musí mít název');
  if (Object.values(d.layerCombinations).some((c) => c.id !== exceptId && c.name === name))
    fail('invalid', `Kombinace „${name}“ už v projektu je – zvolte jiný název`);
  return name;
}

/** Účinný stav všech vrstev pohledu (kombinace + místní úpravy). */
const viewStates = (d: DisplaySettings, v: GraphicView): Record<Id, LayerState> =>
  Object.fromEntries(Object.keys(d.layers).map((id) => [id, layerState(d, v, id)]));

/** Pohled začne používat kombinaci; místní úpravy vrstev se tím zruší (stav je celý v kombinaci). */
function useCombo<V extends View | View3d>(v: V, id: Id | null): V {
  const { layerStates: _drop, ...local } = v.local;
  return { ...v, layerCombinationId: id, local };
}

const putDisplay = (m: Model, d: DisplaySettings) => setDisplay(m, d);

/** Pohled, který si kombinaci pamatuje: půdorys, nebo 3D pohled (H1c – panel Vrstvy ve 3D jako v půdorysu). */
interface ComboView {
  readonly view: GraphicView;
  use(m: Model, id: Id | null): Model;
}
function comboView(m: Model, id: Id): ComboView {
  const v3 = m.views3d[id];
  if (v3) return { view: v3, use: (mm, c) => putView3d(mm, useCombo(v3, c)) };
  const v = editableViewOf(m, id);
  return { view: v, use: (mm, c) => putView(mm, useCombo(v, c)) };
}

export const layerCombinationCreate = defineCommand<{ name: string; viewId?: Id }>({
  name: 'layerCombination.create',
  label: 'Uložit kombinaci vrstev jako…',
  description:
    'Uloží novou pojmenovanou kombinaci vrstev. S viewId (půdorys nebo 3D pohled) ze stavu vrstev pohledu ' +
    '(kombinace + místní úpravy) ' +
    'a pohled ji začne používat; bez viewId vše vidět. Styl se nemění.',
  group: 'Zobrazení',
  params: S.object({ name: { type: 'string' }, viewId: S.id }, ['name']),
  run(model, p, ctx) {
    const d = model.display;
    const view = p.viewId ? comboView(model, p.viewId) : null;
    const states = view
      ? viewStates(d, view.view)
      : Object.fromEntries(Object.keys(d.layers).map((id) => [id, { visible: true, locked: false }]));
    const combo: LayerCombination = { id: ctx.newId(), name: comboName(d, p.name), states };
    const m = putDisplay(model, { ...d, layerCombinations: { ...d.layerCombinations, [combo.id]: combo } });
    return { model: view ? view.use(m, combo.id) : m, created: [combo.id] };
  },
});

export const layerCombinationRename = defineCommand<{ combinationId: Id; name: string }>({
  name: 'layerCombination.rename',
  label: 'Přejmenovat kombinaci vrstev',
  description: 'Přejmenuje kombinaci vrstev; název musí být jedinečný.',
  group: 'Zobrazení',
  params: S.object({ combinationId: S.id, name: { type: 'string' } }, ['combinationId', 'name']),
  run(model, p) {
    const d = model.display;
    const c = comboOf(model, p.combinationId);
    const next = { ...c, name: comboName(d, p.name, c.id) };
    return {
      model: putDisplay(model, { ...d, layerCombinations: { ...d.layerCombinations, [c.id]: next } }),
    };
  },
});

export const layerCombinationSave = defineCommand<{ combinationId: Id; viewId: Id }>({
  name: 'layerCombination.save',
  label: 'Přepsat kombinaci vrstev',
  description:
    'Přepíše kombinaci vrstev stavem vrstev pohledu (kombinace + místní úpravy); pohled ji pak používá bez ' +
    'úprav. Změna platí ve všech pohledech s touto kombinací i ve stylech, které ji mají jako výchozí.',
  group: 'Zobrazení',
  params: S.object({ combinationId: S.id, viewId: S.id }, ['combinationId', 'viewId']),
  run(model, p) {
    const d = model.display;
    const c = comboOf(model, p.combinationId);
    const view = comboView(model, p.viewId);
    const next = { ...c, states: viewStates(d, view.view) };
    const m = putDisplay(model, { ...d, layerCombinations: { ...d.layerCombinations, [c.id]: next } });
    return { model: view.use(m, c.id) };
  },
});

/** Všechny pohledy se svým druhem (kombinaci si může pamatovat každý grafický pohled). */
export const layerCombinationDelete = defineCommand<{ combinationId: Id }>({
  name: 'layerCombination.delete',
  label: 'Smazat kombinaci vrstev',
  description:
    'Smaže kombinaci vrstev; pohledy všech druhů (půdorysy, 3D, řezy, pohledy místnosti) s ní se vrátí k výchozí kombinaci svého stylu. Výchozí kombinaci stylu ' +
    'smazat nejde (layerCombination.list › defaultOf).',
  group: 'Zobrazení',
  params: S.object({ combinationId: S.id }, ['combinationId']),
  run(model, p) {
    const d = model.display;
    const c = comboOf(model, p.combinationId);
    const owner = Object.values(d.styles).find((s) => s.layerCombinationId === c.id);
    if (owner) fail('invalid', `Kombinace „${c.name}“ je výchozí ve stylu ${owner.name} – smazat nejde`);
    const { [c.id]: _gone, ...rest } = d.layerCombinations;
    const m = dropComboRefs(putDisplay(model, { ...d, layerCombinations: rest }), new Set([c.id]));
    return { model: m };
  },
});

export const viewSetLayerCombination = defineCommand<{ viewId: Id; combinationId: Id | null }>({
  name: 'view.setLayerCombination',
  label: 'Kombinace vrstev',
  description:
    'Pohled (půdorys nebo 3D pohled) začne používat kombinaci vrstev (pamatuje si ji; styl se nemění); ' +
    'místní úpravy vrstev se ' +
    'zruší. null = výchozí kombinace stylu pohledu. Seznam: layerCombination.list.',
  group: 'Zobrazení',
  params: S.object({ viewId: S.id, combinationId: { oneOf: [S.id, { type: 'null' }] } }, [
    'viewId',
    'combinationId',
  ]),
  run(model, p) {
    if (p.combinationId) comboOf(model, p.combinationId);
    return { model: comboView(model, p.viewId).use(model, p.combinationId) };
  },
});

export const LAYER_COMBINATION_COMMANDS = [
  layerCombinationCreate,
  layerCombinationRename,
  layerCombinationSave,
  layerCombinationDelete,
  viewSetLayerCombination,
] as const;
