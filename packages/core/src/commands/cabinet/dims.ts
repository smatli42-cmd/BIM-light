// Vlastní kóty pohledů skříně (připomínka uživatele 2026-12-11 / 4): přidat a smazat. Body jsou v lokální
// soustavě skříně podle pohledu (čelo x / z, řez y / z, půdorys x / y), takže se kóta pohne se skříní.
import { CABINET_DIM_VIEWS, type CabinetDimView } from '../../cabinet/types.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import { autoDimKeys } from '../../cabinet/editor-auto-dims.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { cabinetOf, GROUP, putCabinet } from './shared.ts';

const nextDimId = (ids: readonly string[]) => {
  let n = 1;
  while (ids.includes(`k${n}`)) n++;
  return `k${n}`;
};

export const cabinetAddDim = defineCommand<{
  cabinetId: Id;
  view: CabinetDimView;
  a: Vec2;
  b: Vec2;
  offset: number;
}>({
  name: 'cabinet.addDim',
  label: 'Kóta skříně',
  description:
    'Vlastní kóta pohledu skříně view (front = čelo, body x / z; section = řez, body y / z; plan = půdorys, ' +
    'body x / y) v lokální soustavě skříně (x zleva po čele, y od čela dozadu, z od spodku, mm). Kóta je ' +
    'vodorovná nebo svislá podle delšího průmětu a–b; offset = odsazení kótovací čáry od bodu a (mm). Vrací id.',
  group: GROUP,
  params: S.object(
    {
      cabinetId: S.id,
      view: S.enumOf(CABINET_DIM_VIEWS, 'pohled: front / section / plan'),
      a: S.point,
      b: S.point,
      offset: S.number('odsazení kótovací čáry od bodu a (mm)'),
    },
    ['cabinetId', 'view', 'a', 'b', 'offset'],
  ),
  run(model, { cabinetId, view, a, b, offset }) {
    const c = cabinetOf(model, cabinetId);
    if (![a.x, a.y, b.x, b.y, offset].every(Number.isFinite))
      fail('invalid-params', 'a, b, offset: konečná čísla');
    if (Math.hypot(b.x - a.x, b.y - a.y) < 1) fail('invalid-params', 'a, b: kóta potřebuje dva různé body');
    const dims = c.dims ?? [];
    const id = nextDimId(dims.map((d) => d.id));
    const dim = { id, view, a: { x: a.x, y: a.y }, b: { x: b.x, y: b.y }, offset };
    return { model: putCabinet(model, { ...c, dims: [...dims, dim] }), created: [id] };
  },
});

export const cabinetDeleteDims = defineCommand<{ cabinetId: Id; dimIds: string[] }>({
  name: 'cabinet.deleteDims',
  label: 'Smazat kóty skříně',
  description: 'Smaže vlastní kóty dimIds pohledů skříně cabinetId (id ukáže cabinet.list › dims).',
  group: GROUP,
  params: S.object({ cabinetId: S.id, dimIds: { type: 'array', items: { type: 'string' }, minItems: 1 } }, [
    'cabinetId',
    'dimIds',
  ]),
  run(model, { cabinetId, dimIds }) {
    const c = cabinetOf(model, cabinetId);
    const dims = c.dims ?? [];
    for (const id of dimIds)
      if (!dims.some((d) => d.id === id)) fail('not-found', `Kóta ${id} ve skříni není`);
    return { model: putCabinet(model, { ...c, dims: dims.filter((d) => !dimIds.includes(d.id)) }) };
  },
});

export const cabinetHideAutoDims = defineCommand<{ cabinetId: Id; keys: string[] }>({
  name: 'cabinet.hideAutoDims',
  label: 'Smazat automatické kóty',
  description:
    'Smaže automatické kóty skříně keys (klíče z dotazu cabinet.autoDims, např. „čelo:dílce-š/side-l~bar:r:0“). Smazaná ' +
    'kóta zůstane smazaná i po přestavbě skříně (ruční úprava se zámkem), vrátí ji cabinet.resetAutoDims.',
  group: GROUP,
  params: S.object({ cabinetId: S.id, keys: { type: 'array', items: { type: 'string' }, minItems: 1 } }, [
    'cabinetId',
    'keys',
  ]),
  run(model, { cabinetId, keys }) {
    const c = cabinetOf(model, cabinetId);
    const known = autoDimKeys(model, c);
    for (const k of keys) if (!known.has(k)) fail('not-found', `Automatická kóta ${k} ve skříni není`);
    const hiddenDims = [...new Set([...(c.hiddenDims ?? []), ...keys])];
    return { model: putCabinet(model, { ...c, hiddenDims }) };
  },
});

export const cabinetResetAutoDims = defineCommand<{ cabinetId: Id }>({
  name: 'cabinet.resetAutoDims',
  label: 'Obnovit automatické kóty',
  description: 'Vrátí všechny smazané automatické kóty skříně (výchozí stav kót pohledu a řezu).',
  group: GROUP,
  params: S.object({ cabinetId: S.id }, ['cabinetId']),
  run(model, { cabinetId }) {
    const { hiddenDims: _, ...c } = cabinetOf(model, cabinetId);
    return { model: putCabinet(model, c) };
  },
});
