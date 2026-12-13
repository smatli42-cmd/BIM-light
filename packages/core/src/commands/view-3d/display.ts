// Příkazy grafiky 3D pohledu – stejné jako u půdorysu (základ 26): styl, filtr rekonstrukce, vrstva.
import type { Id } from '../../ids/index.ts';
import { layerState } from '../../view/effective.ts';
import { styleOf } from '../lookup.ts';
import { checkPhaseFilter } from '../view/phase.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { putView3d, view3dOf } from './view-3d.ts';

export const view3dSetStyle = defineCommand<{ viewId: Id; styleId: Id }>({
  name: 'view3d.setStyle',
  label: 'Styl 3D pohledu',
  description: 'Přepne styl 3D pohledu; místní úpravy (vrstvy) se zruší.',
  group: 'Zobrazení',
  params: S.object({ viewId: S.id, styleId: S.id }, ['viewId', 'styleId']),
  run(model, p) {
    styleOf(model, p.styleId);
    return { model: putView3d(model, { ...view3dOf(model, p.viewId), styleId: p.styleId, local: {} }) };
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
}>({
  name: 'view3d.setLayerState',
  label: 'Vrstva ve 3D',
  description:
    'Zapne / vypne viditelnost nebo zámek vrstvy ve 3D pohledu (místní úprava stylu); zamčenou vrstvu ' +
    've 3D nejde vybrat. Neuvedená položka zůstane.',
  group: 'Zobrazení',
  params: S.object(
    { viewId: S.id, layerId: S.id, visible: { type: 'boolean' }, locked: { type: 'boolean' } },
    ['viewId', 'layerId'],
  ),
  run(model, p) {
    if (!model.display.layers[p.layerId]) fail('not-found', 'Vrstva neexistuje');
    const v = view3dOf(model, p.viewId);
    const cur = layerState(model.display, v, p.layerId);
    const next = { visible: p.visible ?? cur.visible, locked: p.locked ?? cur.locked };
    const states = { ...v.local.layerStates, [p.layerId]: next };
    return { model: putView3d(model, { ...v, local: { ...v.local, layerStates: states } }) };
  },
});

export const view3dSetLayerStates = defineCommand<{
  viewId: Id;
  states: Record<Id, { visible?: boolean; locked?: boolean }>;
}>({
  name: 'view3d.setLayerStates',
  label: 'Vrstvy ve 3D',
  description:
    'Nastaví viditelnost nebo zámek více vrstev 3D pohledu najednou (jeden krok Zpět), např. rodič ' +
    've stromu vrstev i všechny jeho podkategorie.',
  group: 'Zobrazení',
  params: S.object(
    { viewId: S.id, states: { type: 'object', description: 'id vrstvy → { visible?, locked? }' } },
    ['viewId', 'states'],
  ),
  run(model, p) {
    const v = view3dOf(model, p.viewId);
    const next = { ...v.local.layerStates };
    for (const [id, st] of Object.entries(p.states)) {
      if (!model.display.layers[id]) fail('not-found', `Vrstva ${id} neexistuje`);
      const cur = layerState(model.display, v, id);
      next[id] = { visible: st.visible ?? cur.visible, locked: st.locked ?? cur.locked };
    }
    return { model: putView3d(model, { ...v, local: { ...v.local, layerStates: next } }) };
  },
});
