// Trvalé skrytí prvků v pohledu (Revit „Skrýt v pohledu – prvky“ a „Odkrýt prvek“ v režimu Zobrazit skryté
// prvky): příkazy pro půdorys, řez i 3D pohled. Mění jen seznam skrytých v datech pohledu, ne prvky.
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { hideableIds, withHidden, withoutHidden } from '../../view/hidden.ts';
import { withSameType } from '../../view/hidden-category.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

type Kind = 'views' | 'views3d' | 'sections';
const KINDS: readonly Kind[] = ['views', 'views3d', 'sections'];

/** Trvale skryté prvky pohledu libovolného druhu (půdorys, 3D, řez); neznámé id = chyba. */
export function hiddenOf(m: Model, viewId: Id): readonly Id[] {
  for (const k of KINDS) {
    const v = m[k][viewId];
    if (v) return v.hiddenElements ?? [];
  }
  return fail('not-found', `Pohled ${viewId} neexistuje`);
}

/** Sada pohledu libovolného druhu. */
export const setOfView = (m: Model, viewId: Id): Id =>
  (m.views[viewId] ?? m.views3d[viewId] ?? m.sections[viewId])?.styleId ??
  fail('not-found', `Pohled ${viewId} neexistuje`);

export function putHidden(m: Model, viewId: Id, hidden: readonly Id[]): Model {
  for (const k of KINDS) {
    const v = m[k][viewId];
    if (!v) continue;
    const { hiddenElements: _, ...rest } = v;
    const next = hidden.length ? { ...rest, hiddenElements: hidden } : rest;
    return { ...m, [k]: { ...m[k], [viewId]: next } };
  }
  return fail('not-found', `Pohled ${viewId} neexistuje`);
}

/** Popis parametru `elementIds` příkazů skrytí (trvalého i dočasného). */
export const ELEMENT_IDS =
  'id prvků a anotací všech druhů s vlastní kresbou: stěny, desky, střechy, trámy, schodiště, zábradlí, ' +
  'místnosti, otvory, elektro prvky, kóty, výškové kóty, popisy skladby, značky stěn, značky řezů, 2D kresba';

/** Parametr `sameType` příkazů Skrýt v pohledu / v sadě. */
export const SAME_TYPE = {
  type: 'boolean',
  description:
    'true = i všechny ostatní prvky stejného typu v projektu (skříně: stejné kusy); prvky přidané později ne',
} as const;

const VIEW_ID = { ...S.id, description: 'id půdorysu, řezu nebo 3D pohledu' };

export const viewHideElements = defineCommand<{ viewId: Id; elementIds: Id[]; sameType?: boolean }>({
  name: 'view.hideElements',
  label: 'Skrýt v pohledu',
  description:
    'Trvale skryje prvky v pohledu (půdorys, řez nebo 3D; Revit Skrýt v pohledu – prvky) – prvky stavby ' +
    'i anotace všech druhů (schodiště, zábradlí, elektro, kóty, 2D kresba…). Pohled si to pamatuje i po ' +
    'zavření okna. Jen zobrazení: napojení a ořezy ostatních prvků se nemění. Celou kategorii: view.hideCategoryOf. Zpět: view.unhideElements.',
  group: 'Zobrazení',
  params: S.object(
    {
      viewId: VIEW_ID,
      elementIds: { type: 'array', items: S.id, description: ELEMENT_IDS },
      sameType: SAME_TYPE,
    },
    ['viewId', 'elementIds'],
  ),
  run(model, p) {
    const ok = hideableIds(model, p.sameType ? withSameType(model, p.elementIds) : p.elementIds);
    if (ok.ids.length === 0) fail('invalid', ok.reason);
    return { model: putHidden(model, p.viewId, withHidden(hiddenOf(model, p.viewId), ok.ids)) };
  },
});

export const viewUnhideElements = defineCommand<{ viewId: Id; elementIds?: Id[] }>({
  name: 'view.unhideElements',
  label: 'Odkrýt v pohledu',
  description:
    'Odkryje trvale skryté prvky v pohledu (Revit Odkrýt prvek); bez elementIds odkryje všechny. ' +
    'Seznam skrytých vrací dotaz view.hidden.',
  group: 'Zobrazení',
  params: S.object(
    {
      viewId: VIEW_ID,
      elementIds: { type: 'array', items: S.id, description: 'id prvků; chybí = odkrýt vše' },
    },
    ['viewId'],
  ),
  run(model, p) {
    const before = hiddenOf(model, p.viewId);
    const after = withoutHidden(before, p.elementIds);
    if (after.length === before.length) fail('invalid', 'Žádný ze zadaných prvků není v pohledu skrytý');
    return { model: putHidden(model, p.viewId, after) };
  },
});

export const HIDDEN_COMMANDS = [viewHideElements, viewUnhideElements] as const;
