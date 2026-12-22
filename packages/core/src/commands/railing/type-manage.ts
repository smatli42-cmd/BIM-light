// Příkazy: kopie, smazání s náhradou a vyčištění typů zábradlí (docs/maketa-editor-typu-ostatni.md, část 1 – stejně
// jako u ostatních typů).
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { omitIds } from '../../model/update.ts';
import { nextRailingMark, putRailingType, railingTypeUsage } from '../../railing/library.ts';
import type { RailingType } from '../../railing/types.ts';
import { S } from '../schema.ts';
import { keptTypes } from '../type-library/kept.ts';
import { defineCommand, fail } from '../types.ts';
import { GROUP, railingOf } from './shared.ts';
import { railingTypeOf } from './type.ts';

/** Zábradlí `ids` (vždy typu `from`) přejdou na typ `to`. */
function reassigned(m: Model, ids: readonly Id[], from: RailingType, to: Id): Model {
  const list = ids.map((id) => railingOf(m, id));
  if (list.some((r) => r.typeId !== from.id))
    fail('invalid-params', `Některé zábradlí není typu „${from.name}“`);
  const moved = Object.fromEntries(list.map((r) => [r.id, { ...r, typeId: to }]));
  return { ...m, railings: { ...m.railings, ...moved } };
}

export const railingTypeDuplicate = defineCommand<{
  typeId: Id;
  name?: string;
  mark?: string;
  railingIds?: Id[];
}>({
  name: 'railingType.duplicate',
  label: 'Duplikovat typ zábradlí',
  description:
    'Zkopíruje typ zábradlí (nový název a další volná značka, nebo zadaná mark); vrací id kopie. railingIds = ' +
    'zábradlí tohoto typu, která rovnou přejdou na kopii („upravit jen kopii“).',
  group: GROUP,
  params: S.object(
    {
      typeId: S.id,
      name: { type: 'string', description: 'název kopie' },
      mark: { type: 'string', description: 'značka kopie' },
      railingIds: { type: 'array', items: S.id, description: 'zábradlí typu, která přejdou na kopii' },
    },
    ['typeId'],
  ),
  run(model, p, ctx) {
    const from = railingTypeOf(model, p.typeId);
    const { source: _s, ...rest } = from;
    const t: RailingType = {
      ...rest,
      id: ctx.newId(),
      name: p.name ?? `${rest.name} (kopie)`,
      mark: p.mark ?? nextRailingMark(model),
    };
    const m = putRailingType(model, t);
    return { model: p.railingIds ? reassigned(m, p.railingIds, from, t.id) : m, created: [t.id] };
  },
});

export const railingTypeDelete = defineCommand<{ typeId: Id; replacementId?: Id }>({
  name: 'railingType.delete',
  label: 'Smazat typ zábradlí',
  description:
    'Smaže typ zábradlí. Používají-li ho zábradlí, je nutná náhrada replacementId: dostanou náhradní typ. ' +
    'Bez náhrady se smazání odmítne.',
  group: GROUP,
  params: S.object({ typeId: S.id, replacementId: S.id }, ['typeId']),
  run(model, p) {
    const t = railingTypeOf(model, p.typeId);
    const used = railingTypeUsage(model, t.id);
    if (used && !p.replacementId) fail('invalid', `Typ „${t.name}“ používá ${used} zábradlí; zvol náhradu`);
    if (p.replacementId === t.id) fail('invalid', 'Náhrada musí být jiný typ');
    const ids = Object.values(model.railings ?? {}).flatMap((r) => (r.typeId === t.id ? [r.id] : []));
    const m = p.replacementId ? reassigned(model, ids, t, railingTypeOf(model, p.replacementId).id) : model;
    return { model: { ...m, railingTypes: omitIds(m.railingTypes, [t.id]) } };
  },
});

export const railingTypePurgeUnused = defineCommand<Record<string, never>>({
  name: 'railingType.purgeUnused',
  label: 'Vyčistit nepoužité typy zábradlí',
  description:
    'Smaže typy zábradlí, které nepoužívá žádné zábradlí (jako Purge v Revitu). Jeden typ v projektu vždy zůstane.',
  group: GROUP,
  params: S.object({}, []),
  run: (m) => ({
    model: { ...m, railingTypes: keptTypes(m.railingTypes ?? {}, (id) => railingTypeUsage(m, id) > 0) },
  }),
});
