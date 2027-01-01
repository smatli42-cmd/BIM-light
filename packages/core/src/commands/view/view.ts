// Příkazy pohledu (základ 26): nový pohled, přepnutí stylu, měřítko, místní úpravy, Vrátit.
// Nic z toho nemění prvky modelu ani kóty.
import type { Id } from '../../ids/index.ts';
import { DEFAULT_CUT_HEIGHT } from '../../wall/layers.ts';
import type { Model } from '../../model/types.ts';
import { putView } from '../../model/update.ts';
import { patchLayerState } from '../../style/layer-mode.ts';
import { LAYER_MODES, type Detail, type LayerMode } from '../../style/types.ts';
import { layerState } from '../../view/effective.ts';
import type { LayerStatesPatch } from '../../view/layer-panel.ts';
import { likeStyle, withStyle } from '../../view/by-style.ts';
import type { View } from '../../view/types.ts';
import { freeViewName } from '../../view/working.ts';
import { editableViewOf, storeyOf, styleOf, viewOf } from '../lookup.ts';
import { putSection } from '../section/section.ts';
import { putView3d } from '../view-3d/view-3d.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { styleNotes } from './style-notes.ts';
import { LAYER_STATES_SCHEMA, withLayerStates } from './layer-states.ts';

const SCALE = S.number('jmenovatel měřítka (50 = 1:50)', { exclusiveMinimum: 0 });
const change = (model: Model, id: Id, fn: (v: View) => View) => ({
  model: putView(model, fn(viewOf(model, id))),
});
/** Změna místních úprav vzhledu – zamčený pohled ji odmítne. */
const changeLocal = (model: Model, id: Id, fn: (v: View) => View) => ({
  model: putView(model, fn(editableViewOf(model, id))),
});

export const viewCreate = defineCommand<{
  storeyId: Id;
  styleId: Id;
  scale?: number;
  name?: string;
  saved?: boolean;
  kind?: 'foundation' | 'ceiling';
}>({
  name: 'view.create',
  label: 'Nový pohled',
  description:
    'Vytvoří uložený pohled: podlaží + styl + měřítko (výchozí měřítko nabídne styl). saved: false = ' +
    'pracovní okno podlaží (bývá jen jedno, vzniká s podlažím). kind: foundation = půdorys základů (jen základy podlaží, ' +
    'bez stěn, šraf a nábytku; s prvním základem vznikne sám), ceiling = pohled na strop (podhledy, stěny a otvory; s prvním ' +
    'podhledem na podlaží vznikne sám).',
  group: 'Zobrazení',
  params: S.object(
    {
      storeyId: S.id,
      styleId: S.id,
      scale: SCALE,
      name: { type: 'string' },
      saved: { type: 'boolean' },
      kind: S.enumOf(['foundation', 'ceiling'], 'druh pohledu; chybí = běžný půdorys'),
    },
    ['storeyId', 'styleId'],
  ),
  run(model, p, ctx) {
    const storey = storeyOf(model, p.storeyId);
    const style = styleOf(model, p.styleId);
    const view: View = {
      id: ctx.newId(),
      name:
        p.name ??
        (p.kind
          ? freeViewName(model, p.kind === 'ceiling' ? `Podhledy ${storey.name}` : 'Základy')
          : `${storey.name} – ${style.name}`),
      storeyId: storey.id,
      crop: null,
      scale: p.scale ?? style.defaultScale,
      styleId: style.id,
      local: {},
      activeAnnotationLayerId: null,
      cutPlane: DEFAULT_CUT_HEIGHT,
      elementOverrides: {},
      phaseFilterId: null,
      saved: p.kind ? true : (p.saved ?? true),
      ...(p.kind && { kind: p.kind }),
    };
    return { model: putView(model, view), created: [view.id] };
  },
});

export const viewSetStyle = defineCommand<{ viewId: Id; styleId: Id }>({
  name: 'view.setStyle',
  label: 'Přepnout sadu',
  description:
    'Přepne styl pohledu jedním klikem. Místní úpravy zůstanou u stylu, ze kterého se odchází, a s návratem na ' +
    'něj se vrátí; stejný styl znovu je zruší. Aktivní skupina anotací i kombinace ' +
    'vrstev budou podle stylu (výchozí kombinace stylu).',
  group: 'Zobrazení',
  params: S.object({ viewId: S.id, styleId: S.id }, ['viewId', 'styleId']),
  run(model, p) {
    styleOf(model, p.styleId);
    const was = viewOf(model, p.viewId);
    const next: View = {
      ...withStyle(was, p.styleId),
      activeAnnotationLayerId: null,
      layerCombinationId: null,
    };
    const notes = styleNotes(model, was, next);
    return { model: putView(model, next), ...(notes.length && { notes }) };
  },
});

export const viewSetScale = defineCommand<{ viewId: Id; scale: number }>({
  name: 'view.setScale',
  label: 'Měřítko',
  description:
    'Změní měřítko pohledu. Mění jen tloušťky čar; texty, značky a šrafy mají pevnou velikost na papíře.',
  group: 'Zobrazení',
  params: S.object({ viewId: S.id, scale: SCALE }, ['viewId', 'scale']),
  run: (model, p) => change(model, p.viewId, (v) => ({ ...v, scale: p.scale })),
});

export const LAYER_MODE_SCHEMA = S.enumOf(LAYER_MODES, 'stav vrstvy: normal / halftone (šedá) / hidden');

export const viewSetLayerState = defineCommand<{
  viewId: Id;
  layerId: Id;
  visible?: boolean;
  locked?: boolean;
  mode?: LayerMode;
}>({
  name: 'view.setLayerState',
  label: 'Vrstva v pohledu',
  description:
    'Zapne / vypne viditelnost nebo zámek vrstvy v pohledu (místní úprava stylu, označí „upraveno“). ' +
    'mode = normal | halftone | hidden nastaví stav Normální / Šedá / Skrytá (Šedá = barva prolnutá ' +
    's bílou podle vzhledu šedé stylu, platí i pro podkategorie).',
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
    return changeLocal(model, p.viewId, (v) => {
      const cur = layerState(model.display, v, p.layerId);
      const next = patchLayerState(cur, p);
      return { ...v, local: { ...v.local, layerStates: { ...v.local.layerStates, [p.layerId]: next } } };
    });
  },
});

export const viewSetDetail = defineCommand<{ viewId: Id; detail: Detail }>({
  name: 'view.setDetail',
  label: 'Podrobnost v pohledu',
  description: 'Změní podrobnost kresby v pohledu (místní úprava stylu).',
  group: 'Zobrazení',
  params: S.object({ viewId: S.id, detail: S.enumOf(['coarse', 'medium', 'fine'], 'podrobnost') }, [
    'viewId',
    'detail',
  ]),
  run: (model, p) => changeLocal(model, p.viewId, (v) => ({ ...v, local: { ...v.local, detail: p.detail } })),
});

/** Pohled, řez, 3D pohled i výkres obkladu přesně podle stylu. */
function resetToStyle(m: Model, id: Id): Model {
  const sec = m.sections[id];
  if (sec) return putSection(m, likeStyle(sec));
  const v3 = m.views3d[id];
  if (v3) return putView3d(m, likeStyle(v3));
  const e = m.roomElevations[id];
  if (e) return { ...m, roomElevations: { ...m.roomElevations, [id]: likeStyle(e) } };
  return putView(m, likeStyle(viewOf(m, id)));
}

export const viewResetToStyle = defineCommand<{ viewId: Id }>({
  name: 'view.resetToStyle',
  label: 'Vrátit k sadě',
  description:
    'Zruší všechny místní úpravy pohledu (vrstvy i jejich vlastní kombinaci, položky, pravidla pohledu, podrobnost, ' +
    'filtr rekonstrukce); pohled bude přesně podle stylu. viewId může být i řez, pohled na fasádu, 3D pohled nebo ' +
    'výkres obkladu. Jednu úpravu vrátí view.resetOverrides.',
  group: 'Zobrazení',
  params: S.object({ viewId: S.id }, ['viewId']),
  run: (model, p) => ({ model: resetToStyle(model, p.viewId) }),
});

export const viewSetActiveAnnotationLayer = defineCommand<{ viewId: Id; layerId: Id | null }>({
  name: 'view.setActiveAnnotationLayer',
  label: 'Aktivní skupina anotací',
  description: 'Nastaví skupinu anotací, do které jdou nové kóty (null = výchozí podle stylu).',
  group: 'Zobrazení',
  params: S.object({ viewId: S.id, layerId: { oneOf: [S.id, { type: 'null' }] } }, ['viewId', 'layerId']),
  run(model, p) {
    if (p.layerId !== null && model.display.layers[p.layerId]?.kind !== 'annotation') {
      fail('invalid', 'Aktivní může být jen skupina anotací');
    }
    return change(model, p.viewId, (v) => ({ ...v, activeAnnotationLayerId: p.layerId }));
  },
});

export const viewSetOverrideCombination = defineCommand<{ viewId: Id; combinationId: Id | null }>({
  name: 'view.setOverrideCombination',
  label: 'Kombinace přepisů v pohledu',
  description:
    'Použije v pohledu jinou kombinaci grafických přepisů (např. fáze); null vrátí kombinaci ze stylu.',
  group: 'Zobrazení',
  params: S.object({ viewId: S.id, combinationId: { oneOf: [S.id, { type: 'null' }] } }, [
    'viewId',
    'combinationId',
  ]),
  run(model, p) {
    const id = p.combinationId;
    if (id !== null && !model.display.overrideCombinations[id]) fail('not-found', 'Kombinace neexistuje');
    return changeLocal(model, p.viewId, (v) => {
      const { overrideCombinationId: _old, ...local } = v.local;
      return { ...v, local: id === null ? local : { ...local, overrideCombinationId: id } };
    });
  },
});

export const viewSetLayerStates = defineCommand<{
  viewId: Id;
  states: LayerStatesPatch;
}>({
  name: 'view.setLayerStates',
  label: 'Vrstvy v pohledu',
  description:
    'Nastaví viditelnost nebo zámek více vrstev pohledu najednou (jeden krok Zpět), např. skrýt ostatní ' +
    'vrstvy nebo přepnout zobrazené / skryté. Vrátit jednu vrstvu podle stylu: { "<id>": null }.',
  group: 'Zobrazení',
  params: S.object(
    {
      viewId: S.id,
      states: LAYER_STATES_SCHEMA,
    },
    ['viewId', 'states'],
  ),
  run(model, p) {
    return changeLocal(model, p.viewId, (v) => withLayerStates(model.display, v, p.states));
  },
});
