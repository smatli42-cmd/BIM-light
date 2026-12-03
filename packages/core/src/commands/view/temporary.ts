// Dočasné skrytí / izolace prvků v okně (Revit HH / HI / HR, Archicad „Skrýt vybrané“): příkazy pro
// půdorys, řez i 3D pohled – stejné id pohledu jako v ostatních příkazech. Mění jen stav pohledu, ne prvky.
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { hideableIds } from '../../view/hidden.ts';
import { tempHide, tempIsolate, type TempVisibility } from '../../view/temporary.ts';
import { ELEMENT_IDS } from './hidden.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

type Kind = 'views' | 'views3d' | 'sections';
const KINDS: readonly Kind[] = ['views', 'views3d', 'sections'];

/** Dočasný stav pohledu libovolného druhu (půdorys, 3D, řez); neznámé id = chyba. */
export function temporaryOf(m: Model, viewId: Id): TempVisibility | null {
  for (const k of KINDS) {
    const v = m[k][viewId];
    if (v) return v.temporary ?? null;
  }
  return fail('not-found', `Pohled ${viewId} neexistuje`);
}

function putTemporary(m: Model, viewId: Id, temp: TempVisibility | null): Model {
  for (const k of KINDS) {
    const v = m[k][viewId];
    if (v) return { ...m, [k]: { ...m[k], [viewId]: { ...v, temporary: temp } } };
  }
  return fail('not-found', `Pohled ${viewId} neexistuje`);
}

/** Jen id, která jdou v pohledu skrýt (registr druhů: existují a mají vlastní kresbu). */
function known(m: Model, ids: readonly Id[]): Id[] {
  const ok = hideableIds(m, ids);
  if (ok.ids.length === 0) fail('invalid', ok.reason);
  return ok.ids;
}

const PARAMS = S.object(
  {
    viewId: { ...S.id, description: 'id půdorysu, řezu nebo 3D pohledu' },
    elementIds: { type: 'array', items: S.id, description: ELEMENT_IDS },
  },
  ['viewId', 'elementIds'],
);

export const viewHideTemporary = defineCommand<{ viewId: Id; elementIds: Id[] }>({
  name: 'view.hideTemporary',
  label: 'Dočasně skrýt',
  description:
    'Dočasně skryje prvky v okně (půdorys, řez nebo 3D pohled; Revit HH). V izolaci je z ní odebere. ' +
    'Jen zobrazení: napojení a ořezy ostatních prvků se nemění. Zpět: view.resetTemporary.',
  group: 'Zobrazení',
  shortcut: 'Alt+H',
  params: PARAMS,
  run(model, p) {
    const temp = tempHide(temporaryOf(model, p.viewId), known(model, p.elementIds));
    return { model: putTemporary(model, p.viewId, temp) };
  },
});

export const viewIsolateTemporary = defineCommand<{ viewId: Id; elementIds: Id[] }>({
  name: 'view.isolateTemporary',
  label: 'Dočasně izolovat',
  description:
    'V okně ukáže jen zadané prvky (Revit HI, Archicad Zobrazit jen výběr); otvory izolovaných stěn ' +
    'a desek zůstanou, volné anotace (kóty, 2D kresba, značky řezů) také. Předchozí dočasné skrytí nahradí.',
  group: 'Zobrazení',
  shortcut: 'Alt+I',
  params: PARAMS,
  run(model, p) {
    const temp = tempIsolate(known(model, p.elementIds));
    return { model: putTemporary(model, p.viewId, temp) };
  },
});

export const viewResetTemporary = defineCommand<{ viewId: Id }>({
  name: 'view.resetTemporary',
  label: 'Zobrazit vše (zrušit dočasné skrytí)',
  description: 'Zruší dočasné skrytí / izolaci v okně (Revit HR); ukáže vše podle stylu a vrstev.',
  group: 'Zobrazení',
  shortcut: 'Alt+R',
  params: S.object({ viewId: S.id }, ['viewId']),
  run(model, p) {
    temporaryOf(model, p.viewId);
    return { model: putTemporary(model, p.viewId, null) };
  },
});

export const TEMPORARY_COMMANDS = [viewHideTemporary, viewIsolateTemporary, viewResetTemporary] as const;
