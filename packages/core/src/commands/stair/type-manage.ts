// Příkazy: kopie, smazání s náhradou a vyčištění typů schodišť (docs/maketa-editor-typu-ostatni.md, část 1 – stejně
// jako u ostatních typů).
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { omitIds } from '../../model/update.ts';
import { nextStairMark, putStairType, stairTypeUsage } from '../../stair/library.ts';
import type { StairType } from '../../stair/types.ts';
import { S } from '../schema.ts';
import { keptTypes } from '../type-library/kept.ts';
import { defineCommand, fail } from '../types.ts';
import { GROUP, stairOf } from './shared.ts';
import { stairTypeOf } from './type.ts';

/** Schodiště `ids` (vždy typu `from`) přejdou na typ `to`. */
function reassigned(m: Model, ids: readonly Id[], from: StairType, to: Id): Model {
  const list = ids.map((id) => stairOf(m, id));
  if (list.some((s) => s.typeId !== from.id))
    fail('invalid-params', `Některé schodiště není typu „${from.name}“`);
  const moved = Object.fromEntries(list.map((s) => [s.id, { ...s, typeId: to }]));
  return { ...m, stairs: { ...m.stairs, ...moved } };
}

export const stairTypeDuplicate = defineCommand<{
  typeId: Id;
  name?: string;
  mark?: string;
  stairIds?: Id[];
}>({
  name: 'stairType.duplicate',
  label: 'Duplikovat typ schodiště',
  description:
    'Zkopíruje typ schodiště (nový název a další volná značka, nebo zadaná mark); vrací id kopie. stairIds = ' +
    'schodiště tohoto typu, která rovnou přejdou na kopii („upravit jen kopii“).',
  group: GROUP,
  params: S.object(
    {
      typeId: S.id,
      name: { type: 'string', description: 'název kopie' },
      mark: { type: 'string', description: 'značka kopie' },
      stairIds: { type: 'array', items: S.id, description: 'schodiště typu, která přejdou na kopii' },
    },
    ['typeId'],
  ),
  run(model, p, ctx) {
    const from = stairTypeOf(model, p.typeId);
    const { source: _s, ...rest } = from;
    const t: StairType = {
      ...rest,
      id: ctx.newId(),
      name: p.name ?? `${rest.name} (kopie)`,
      mark: p.mark ?? nextStairMark(model),
    };
    const m = putStairType(model, t);
    return { model: p.stairIds ? reassigned(m, p.stairIds, from, t.id) : m, created: [t.id] };
  },
});

export const stairTypeDelete = defineCommand<{ typeId: Id; replacementId?: Id }>({
  name: 'stairType.delete',
  label: 'Smazat typ schodiště',
  description:
    'Smaže typ schodiště. Používají-li ho schodiště, je nutná náhrada replacementId: dostanou náhradní typ ' +
    'a přepočítají se. Bez náhrady se smazání odmítne.',
  group: GROUP,
  params: S.object({ typeId: S.id, replacementId: S.id }, ['typeId']),
  run(model, p) {
    const t = stairTypeOf(model, p.typeId);
    const used = stairTypeUsage(model, t.id);
    if (used && !p.replacementId) fail('invalid', `Typ „${t.name}“ používá ${used} schodišť; zvol náhradu`);
    if (p.replacementId === t.id) fail('invalid', 'Náhrada musí být jiný typ');
    const ids = Object.values(model.stairs ?? {}).flatMap((s) => (s.typeId === t.id ? [s.id] : []));
    const m = p.replacementId ? reassigned(model, ids, t, stairTypeOf(model, p.replacementId).id) : model;
    return { model: { ...m, stairTypes: omitIds(m.stairTypes, [t.id]) } };
  },
});

export const stairTypePurgeUnused = defineCommand<Record<string, never>>({
  name: 'stairType.purgeUnused',
  label: 'Vyčistit nepoužité typy schodišť',
  description:
    'Smaže typy schodišť, které nepoužívá žádné schodiště (jako Purge v Revitu). Jeden typ v projektu vždy zůstane.',
  group: GROUP,
  params: S.object({}, []),
  run: (m) => ({
    model: { ...m, stairTypes: keptTypes(m.stairTypes ?? {}, (id) => stairTypeUsage(m, id) > 0) },
  }),
});

export const STAIR_TYPE_MANAGE_COMMANDS = [
  stairTypeDuplicate,
  stairTypeDelete,
  stairTypePurgeUnused,
] as const;
