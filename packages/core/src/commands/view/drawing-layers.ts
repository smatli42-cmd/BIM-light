// Vrstvy v řezu, pohledu (fasádě) a výkresu obkladu (H1c, pokyn uživatele 13. 12.: „Povrchové šrafy Skrytá
// a nic se nestane“): řez i rozvinutý pohled místnosti jsou pohledy se stylem a místními úpravami jako
// půdorys, panel Vrstvy proto řídí ten, který je v okně otevřený. Stejný tvar jako view.setLayerState(s).
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { LAYER_PATCH_DESCRIPTION, patchLayerState, type LayerStatePatch } from '../../style/layer-mode.ts';
import { LAYER_MODES, type LayerMode } from '../../style/types.ts';
import { layerState } from '../../view/effective.ts';
import type { GraphicView } from '../../view/types.ts';
import { roomElevationOf } from '../room-elevation/room-elevation.ts';
import { S } from '../schema.ts';
import { sectionOf } from '../section/section.ts';
import { defineCommand, fail } from '../types.ts';
import { checkedLayerPatch } from './view.ts';

interface Host<V extends GraphicView> {
  /** Předpona příkazu a název parametru s id. */
  readonly prefix: 'section' | 'roomElevation';
  readonly idParam: 'sectionId' | 'roomElevationId';
  readonly what: string;
  readonly group: string;
  get(model: Model, id: Id): V;
  put(model: Model, v: V): Model;
}

type Ids = { sectionId?: Id; roomElevationId?: Id };
type StateParams = Ids & { layerId: Id; visible?: boolean; locked?: boolean; mode?: LayerMode };

function withStates<V extends GraphicView>(model: Model, v: V, patch: Record<Id, LayerStatePatch>): V {
  const next = { ...v.local.layerStates };
  for (const [id, st] of Object.entries(patch)) {
    if (!model.display.layers[id]) fail('not-found', `Vrstva ${id} neexistuje`);
    next[id] = patchLayerState(layerState(model.display, v, id), checkedLayerPatch(st));
  }
  return { ...v, local: { ...v.local, layerStates: next } };
}

type Change = (model: Model, p: Ids, patch: Record<Id, LayerStatePatch>) => { model: Model };

function setOneCommand<V extends GraphicView>(h: Host<V>, change: Change) {
  return defineCommand<StateParams>({
    name: `${h.prefix}.setLayerState`,
    label: `Vrstva v ${h.what}`,
    description:
      `Stav vrstvy v ${h.what} (místní úprava stylu, jako view.setLayerState v půdorysu): visible, ` +
      'locked, mode = normal | halftone | hidden (Normální / Šedá / Skrytá).',
    group: h.group,
    params: S.object(
      {
        [h.idParam]: S.id,
        layerId: S.id,
        visible: { type: 'boolean' },
        locked: { type: 'boolean' },
        mode: S.enumOf(LAYER_MODES, 'stav vrstvy: normal / halftone (šedá) / hidden'),
      },
      [h.idParam, 'layerId'],
    ),
    run: (model, p) => {
      const { layerId, sectionId: _s, roomElevationId: _r, ...patch } = p;
      return change(model, p, { [layerId]: patch });
    },
  });
}

function layerCommands<V extends GraphicView>(h: Host<V>) {
  const idOf = (p: Ids) => p[h.idParam] as Id;
  const change: Change = (model, p, patch) => ({
    model: h.put(model, withStates(model, h.get(model, idOf(p)), patch)),
  });
  const setOne = setOneCommand(h, change);
  const setMany = defineCommand<Ids & { states: Record<Id, LayerStatePatch> }>({
    name: `${h.prefix}.setLayerStates`,
    label: `Vrstvy v ${h.what}`,
    description: `Nastaví stav více vrstev v ${h.what} najednou (jeden krok Zpět).`,
    group: h.group,
    params: S.object(
      { [h.idParam]: S.id, states: { type: 'object', description: LAYER_PATCH_DESCRIPTION } },
      [h.idParam, 'states'],
    ),
    run: (model, p) => change(model, p, p.states),
  });
  const reset = defineCommand<Ids>({
    name: `${h.prefix}.resetLayers`,
    label: `Vrstvy v ${h.what} podle stylu`,
    description: `Zruší místní stavy vrstev v ${h.what}; vrstvy budou podle stylu a jeho kombinace.`,
    group: h.group,
    params: S.object({ [h.idParam]: S.id }, [h.idParam]),
    run(model, p) {
      const v = h.get(model, idOf(p));
      const { layerStates: _old, ...local } = v.local;
      return { model: h.put(model, { ...v, local }) };
    },
  });
  return [setOne, setMany, reset] as const;
}

export const DRAWING_LAYER_COMMANDS = [
  ...layerCommands({
    prefix: 'section',
    idParam: 'sectionId',
    what: 'řezu / pohledu',
    group: 'Řezy a pohledy',
    get: sectionOf,
    put: (m, s) => ({ ...m, sections: { ...m.sections, [s.id]: s } }),
  }),
  ...layerCommands({
    prefix: 'roomElevation',
    idParam: 'roomElevationId',
    what: 'výkresu obkladu',
    group: 'Povrchy',
    get: roomElevationOf,
    put: (m, e) => ({ ...m, roomElevations: { ...m.roomElevations, [e.id]: e } }),
  }),
] as const;
