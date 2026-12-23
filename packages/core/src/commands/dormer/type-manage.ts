// Příkazy: kopie, smazání s náhradou a vyčištění typů vikýřů (docs/maketa-editor-typu-ostatni.md, část 1 – stejně
// jako u ostatních typů). Vikýř, který dostane jiný typ, se přestaví.
import type { Id, IdGenerator } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { omitIds } from '../../model/update.ts';
import { dormerTypeUsage, nextDormerMark, putDormerType } from '../../dormer/dormer-type.ts';
import type { DormerType } from '../../dormer/types.ts';
import { S } from '../schema.ts';
import { keptTypes } from '../type-library/kept.ts';
import { defineCommand, fail } from '../types.ts';
import { dormerTypeOf, rebuild } from './type.ts';

const GROUP = 'Střecha';

/** Vikýře `ids` (vždy typu `from`) přejdou na typ `to` a přestaví se. */
function reassigned(m: Model, ids: readonly Id[], from: DormerType, to: Id, newId: IdGenerator): Model {
  const list = ids.map((id) => m.dormers?.[id] ?? fail('not-found', `Vikýř ${id} neexistuje`));
  if (list.some((d) => d.settings.typeId !== from.id))
    fail('invalid-params', `Některý vikýř není typu „${from.name}“`);
  const moved = Object.fromEntries(
    list.map((d) => [d.id, { ...d, settings: { ...d.settings, typeId: to } }]),
  );
  return rebuild({ ...m, dormers: { ...m.dormers, ...moved } }, to, newId);
}

export const dormerTypeDuplicate = defineCommand<{
  typeId: Id;
  name?: string;
  mark?: string;
  dormerIds?: Id[];
}>({
  name: 'dormerType.duplicate',
  label: 'Duplikovat typ vikýře',
  description:
    'Zkopíruje typ vikýře (nový název a další volná značka, nebo zadaná mark); vrací id kopie. dormerIds = ' +
    'vikýře tohoto typu, které rovnou přejdou na kopii („upravit jen kopii“).',
  group: GROUP,
  params: S.object(
    {
      typeId: S.id,
      name: { type: 'string', description: 'název kopie' },
      mark: { type: 'string', description: 'značka kopie' },
      dormerIds: { type: 'array', items: S.id, description: 'vikýře typu, které přejdou na kopii' },
    },
    ['typeId'],
  ),
  run(model, p, ctx) {
    const from = dormerTypeOf(model, p.typeId);
    const { source: _s, ...rest } = from;
    const copy: DormerType = {
      ...rest,
      id: ctx.newId(),
      name: p.name ?? `${rest.name} (kopie)`,
      mark: p.mark ?? nextDormerMark(model),
    };
    const m = putDormerType(model, copy);
    return {
      model: p.dormerIds ? reassigned(m, p.dormerIds, from, copy.id, ctx.newId) : m,
      created: [copy.id],
    };
  },
});

export const dormerTypeDelete = defineCommand<{ typeId: Id; replacementId?: Id }>({
  name: 'dormerType.delete',
  label: 'Smazat typ vikýře',
  description:
    'Smaže typ vikýře. Používají-li ho vikýře, je nutná náhrada replacementId: dostanou náhradní typ a přestaví ' +
    'se. Bez náhrady se smazání odmítne.',
  group: GROUP,
  params: S.object({ typeId: S.id, replacementId: S.id }, ['typeId']),
  run(model, p, ctx) {
    const t = dormerTypeOf(model, p.typeId);
    const used = dormerTypeUsage(model, t.id);
    if (used && !p.replacementId) fail('invalid', `Typ „${t.name}“ používá ${used} vikýřů; zvol náhradu`);
    if (p.replacementId === t.id) fail('invalid', 'Náhrada musí být jiný typ');
    const ids = Object.values(model.dormers ?? {}).flatMap((d) => (d.settings.typeId === t.id ? [d.id] : []));
    const to = p.replacementId ? dormerTypeOf(model, p.replacementId).id : null;
    const m = to ? reassigned(model, ids, t, to, ctx.newId) : model;
    return { model: { ...m, dormerTypes: omitIds(m.dormerTypes, [t.id]) } };
  },
});

export const dormerTypePurgeUnused = defineCommand<Record<string, never>>({
  name: 'dormerType.purgeUnused',
  label: 'Vyčistit nepoužité typy vikýřů',
  description:
    'Smaže typy vikýřů, které nepoužívá žádný vikýř (jako Purge v Revitu). Jeden typ v projektu vždy zůstane.',
  group: GROUP,
  params: S.object({}, []),
  run: (m) => ({
    model: { ...m, dormerTypes: keptTypes(m.dormerTypes ?? {}, (id) => dormerTypeUsage(m, id) > 0) },
  }),
});

export const DORMER_TYPE_MANAGE_COMMANDS = [
  dormerTypeDuplicate,
  dormerTypeDelete,
  dormerTypePurgeUnused,
] as const;
