// Příkazy typů základů: kopie, smazání s náhradou a vyčištění nepoužitých (stejně jako u ostatních typů,
// docs/maketa-editor-typu-ostatni.md, část 1).
import type { Id } from '../../ids/index.ts';
import { omitIds } from '../../model/update.ts';
import { S } from '../schema.ts';
import { keptTypes } from '../type-library/kept.ts';
import { defineCommand, fail } from '../types.ts';
import { checkDepth, footingOf, footingTypeOf, GROUP, putFootings, putFootingType } from './shared.ts';
import { copied, usedBy } from './type-copy.ts';
import { applied, FIELDS } from './type.ts';

export const footingTypeDuplicate = defineCommand<{
  typeId: Id;
  name?: string;
  mark?: string;
  footingIds?: Id[];
}>({
  name: 'footingType.duplicate',
  label: 'Duplikovat typ základu',
  description:
    'Zkopíruje typ základu (další volná značka); footingIds = základy, které rovnou přejdou na kopii („upravit jen kopii“).',
  group: GROUP,
  params: S.object(
    {
      typeId: S.id,
      name: FIELDS.name,
      mark: FIELDS.mark,
      footingIds: { type: 'array', items: S.id, description: 'základy, které přejdou na kopii' },
    },
    ['typeId'],
  ),
  run(model, p, ctx) {
    const from = footingTypeOf(model, p.typeId);
    const t = applied(model, copied(model, from, ctx.newId), { ...p }, ctx.newId);
    const list = (p.footingIds ?? []).map((id) => footingOf(model, id));
    if (list.some((f) => f.typeId !== from.id))
      fail('invalid-params', `Některý základ není typu „${from.name}“`);
    const moved = list.map((f) => ({ ...f, typeId: t.id }));
    return { model: putFootings(putFootingType(model, t), moved), created: [t.id] };
  },
});

export const footingTypeDelete = defineCommand<{ typeId: Id; replacementId?: Id }>({
  name: 'footingType.delete',
  label: 'Smazat typ základu',
  description:
    'Smaže typ základu. Používaný typ jen s náhradou replacementId, na kterou jeho základy přejdou.',
  group: GROUP,
  params: S.object({ typeId: S.id, replacementId: S.id }, ['typeId']),
  run(model, p) {
    const t = footingTypeOf(model, p.typeId);
    const used = usedBy(model, t.id);
    if (used.length && !p.replacementId)
      fail('invalid', `Typ „${t.name}“ používá ${used.length} základů; zvol náhradu`);
    if (p.replacementId === t.id) fail('invalid', 'Náhrada musí být jiný typ');
    const next = p.replacementId ? footingTypeOf(model, p.replacementId) : t;
    if (used.length && next.shape !== t.shape)
      fail('invalid', 'Náhrada musí být stejného druhu: pas za pas, patka za patku');
    const to = next.id;
    const m = putFootings(
      model,
      used.map((f) => ({ ...f, typeId: to })),
    );
    checkDepth(
      m,
      used.map((f) => f.id),
    );
    return { model: { ...m, footingTypes: omitIds(m.footingTypes, [t.id]) } };
  },
});

export const footingTypePurgeUnused = defineCommand<Record<string, never>>({
  name: 'footingType.purgeUnused',
  label: 'Vyčistit nepoužité typy základů',
  description:
    'Smaže typy základů, které nepoužívá žádný základ (jako Purge v Revitu). Jeden typ v projektu vždy zůstane.',
  group: GROUP,
  params: S.object({}, []),
  run: (m) => ({
    model: { ...m, footingTypes: keptTypes(m.footingTypes, (id) => usedBy(m, id).length > 0) },
  }),
});
