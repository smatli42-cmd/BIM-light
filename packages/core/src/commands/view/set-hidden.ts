// Skrýt v sadě: prvky skryté ve všech pohledech se sadou, i v nových (view/set-hidden.ts). „Uložit do sady“ přesune,
// co je ručně skryté v pohledu: v jiné sadě se pak prvky zase kreslí. Mění jen zobrazení, ne prvky.
import type { Id } from '../../ids/index.ts';
import { hideableIds, withHidden, withoutHidden } from '../../view/hidden.ts';
import { withSameType } from '../../view/hidden-category.ts';
import { storedSetHidden, withSetHidden } from '../../view/set-hidden.ts';
import { itemOf } from '../../rules/items.ts';
import { styleOf } from '../lookup.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { ELEMENT_IDS, hiddenOf, putHidden, SAME_TYPE, setOfView } from './hidden.ts';

const STYLE_ID = { ...S.id, description: 'id sady (stylu) – style.summary' };

export const styleHideElements = defineCommand<{ styleId: Id; elementIds: Id[]; sameType?: boolean }>({
  name: 'style.hideElements',
  label: 'Skrýt v sadě',
  description:
    'Skryje prvky v sadě zobrazení: nekreslí se v žádném pohledu, řezu ani 3D s touto sadou, ani v nově založeném (výkres obkladu vynechá jen zařizovací předměty). ' +
    'V jiných sadách zůstanou vidět. Jen pro jeden pohled: view.hideElements. Zpět: style.unhideElements; seznam: view.hidden.',
  group: 'Zobrazení',
  params: S.object(
    {
      styleId: STYLE_ID,
      elementIds: { type: 'array', items: S.id, description: ELEMENT_IDS },
      sameType: SAME_TYPE,
    },
    ['styleId', 'elementIds'],
  ),
  run(model, p) {
    const { id } = styleOf(model, p.styleId);
    const ok = hideableIds(model, p.sameType ? withSameType(model, p.elementIds) : p.elementIds);
    if (ok.ids.length === 0) fail('invalid', ok.reason);
    return { model: withSetHidden(model, id, withHidden(storedSetHidden(model, id), ok.ids)) };
  },
});

export const styleUnhideElements = defineCommand<{ styleId: Id; elementIds?: Id[] }>({
  name: 'style.unhideElements',
  label: 'Odkrýt v sadě',
  description:
    'Odkryje prvky, které skrývá sada zobrazení (ve všech jejích pohledech); bez elementIds všechny. Co je navíc ručně ' +
    'skryté v pohledu, zůstane skryté (view.unhideElements).',
  group: 'Zobrazení',
  params: S.object(
    {
      styleId: STYLE_ID,
      elementIds: { type: 'array', items: S.id, description: 'id prvků; chybí = odkrýt vše' },
    },
    ['styleId'],
  ),
  run(model, p) {
    const { id } = styleOf(model, p.styleId);
    const before = storedSetHidden(model, id);
    const after = withoutHidden(before, p.elementIds);
    if (after.length === before.length) fail('invalid', 'Žádný ze zadaných prvků sada neskrývá');
    return { model: withSetHidden(model, id, after) };
  },
});

export const styleHideFromView = defineCommand<{ viewId: Id }>({
  name: 'style.hideFromView',
  label: 'Uložit skryté do sady',
  description:
    'Uloží do sady pohledu (půdorys, řez nebo 3D) všechno, co je v něm ručně skryté (view.hideElements): prvky pak ' +
    'skrývá sada ve všech svých pohledech a v pohledu samém už ručně skryté nejsou, takže v jiné sadě budou vidět.',
  group: 'Zobrazení',
  params: S.object({ viewId: { ...S.id, description: 'id půdorysu, řezu nebo 3D pohledu' } }, ['viewId']),
  run(model, p) {
    // Prvky, které mezitím někdo smazal, do sady nejdou.
    const ids = hiddenOf(model, p.viewId).filter((id) => itemOf(model, id));
    if (!ids.length) fail('invalid', 'V pohledu není nic ručně skryté');
    const { id } = styleOf(model, setOfView(model, p.viewId));
    const all = withHidden(storedSetHidden(model, id), ids);
    return { model: withSetHidden(putHidden(model, p.viewId, []), id, all) };
  },
});

export const SET_HIDDEN_COMMANDS = [styleHideElements, styleUnhideElements, styleHideFromView] as const;
