// Příkazy grafiky 3D pohledu – stejné jako u půdorysu (základ 26): styl, filtr rekonstrukce, vrstva.
import type { Id } from '../../ids/index.ts';
import { patchLayerState } from '../../style/layer-mode.ts';
import type { LayerMode } from '../../style/types.ts';
import { layerState } from '../../view/effective.ts';
import { withStyle } from '../../view/by-style.ts';
import type { LayerStatesPatch } from '../../view/layer-panel.ts';
import { styleOf } from '../lookup.ts';
import { checkPhaseFilter } from '../view/phase.ts';
import { checkedLayerPatch, LAYER_STATES_SCHEMA, withLayerStates } from '../view/layer-states.ts';
import { styleNotes } from '../view/style-notes.ts';
import { LAYER_MODE_SCHEMA } from '../view/view.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { putView3d, view3dOf } from './view-3d.ts';

export const view3dSetStyle = defineCommand<{ viewId: Id; styleId: Id }>({
  name: 'view3d.setStyle',
  label: 'Styl 3D pohledu',
  description:
    'Přepne styl 3D pohledu; místní úpravy (vrstvy) zůstanou u původního stylu a vrátí se s ním, stejný styl znovu je zruší.',
  group: 'Zobrazení',
  params: S.object({ viewId: S.id, styleId: S.id }, ['viewId', 'styleId']),
  run(model, p) {
    styleOf(model, p.styleId);
    const was = view3dOf(model, p.viewId);
    const next = withStyle(was, p.styleId);
    const notes = styleNotes(model, was, next);
    return { model: putView3d(model, next), ...(notes.length && { notes }) };
  },
});

export const view3dSetPhaseFilter = defineCommand<{ viewId: Id; filterId: Id | null }>({
  name: 'view3d.setPhaseFilter',
  label: 'Filtr rekonstrukce ve 3D',
  description:
    'Nastaví 3D pohledu filtr rekonstrukce (id předvolby fáze z view.info, null = podle stylu, "all" = vše).',
  group: 'Zobrazení',
  params: S.object({ viewId: S.id, filterId: { oneOf: [S.id, { type: 'null' }] } }, ['viewId', 'filterId']),
  run(model, p) {
    checkPhaseFilter(model, p.filterId);
    return { model: putView3d(model, { ...view3dOf(model, p.viewId), phaseFilterId: p.filterId }) };
  },
});

export const view3dSetLayerState = defineCommand<{
  viewId: Id;
  layerId: Id;
  visible?: boolean;
  locked?: boolean;
  mode?: LayerMode;
}>({
  name: 'view3d.setLayerState',
  label: 'Vrstva ve 3D',
  description:
    'Zapne / vypne viditelnost nebo zámek vrstvy ve 3D pohledu (místní úprava stylu); zamčenou vrstvu ' +
    've 3D nejde vybrat. mode = normal | halftone | hidden (Normální / Šedá / Skrytá; ve 3D zatím zešedne ' +
    'jen úpravy povrchů, šrafy a spárořez). Neuvedená položka zůstane.',
  group: 'Zobrazení',
  params: S.object(
    {
      viewId: S.id,
      layerId: S.id,
      visible: { type: 'boolean' },
      locked: { type: 'boolean' },
      mode: LAYER_MODE_SCHEMA,
    },
    ['viewId', 'layerId'],
  ),
  run(model, p) {
    if (!model.display.layers[p.layerId]) fail('not-found', 'Vrstva neexistuje');
    const v = view3dOf(model, p.viewId);
    const next = patchLayerState(layerState(model.display, v, p.layerId), checkedLayerPatch(p));
    const states = { ...v.local.layerStates, [p.layerId]: next };
    return { model: putView3d(model, { ...v, local: { ...v.local, layerStates: states } }) };
  },
});

export const view3dSetLayerStates = defineCommand<{
  viewId: Id;
  states: LayerStatesPatch;
}>({
  name: 'view3d.setLayerStates',
  label: 'Vrstvy ve 3D',
  description:
    'Nastaví viditelnost, zámek nebo stav (mode) více vrstev 3D pohledu najednou (jeden krok Zpět), např. ' +
    'rodič ve stromu vrstev i všechny jeho podkategorie. Vrátit jednu vrstvu podle stylu: { "<id>": null }.',
  group: 'Zobrazení',
  params: S.object({ viewId: S.id, states: LAYER_STATES_SCHEMA }, ['viewId', 'states']),
  run(model, p) {
    const v = view3dOf(model, p.viewId);
    return { model: putView3d(model, withLayerStates(model.display, v, p.states)) };
  },
});
