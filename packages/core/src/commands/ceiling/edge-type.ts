// Příkazy druhů hran podhledu (P4): nový druh, míry a světlo, kopie, smazání a vyčištění. Míra platí pro všechny hrany
// téhož druhu; jinak jen jedna hrana = kopie druhu a ceiling.setEdge.
import {
  edgeTypeFromLibrary,
  EDGE_KINDS,
  isWallKind,
  type AnyEdgeKind,
  type CeilingEdgeType,
} from '../../ceiling/edge-types.ts';
import type { Ceiling } from '../../ceiling/types.ts';
import { solvedCeiling } from '../../ceiling/solve.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { uniqueName } from '../../model/unique-name.ts';
import { omitIds } from '../../model/update.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { withEdges } from '../../ceiling/edge-carry.ts';
import { withWallEdges } from './edge.ts';
import { EDGE_FIELDS_SCHEMA, edgeTypeOf, edgeTypeWith, putEdgeType, type EdgeFields } from './edge-shared.ts';
import { GROUP, putCeilings } from './shared.ts';

const usesType = (c: Ceiling, id: Id): boolean =>
  !!c.edges?.some((u) => u.edgeTypeId === id) || !!c.wallEdges?.some((u) => u.edgeTypeId === id);
const usedBy = (m: Model, id: Id): Ceiling[] => Object.values(m.ceilings).filter((c) => usesType(c, id));

const freeName = (m: Model, name: string) =>
  uniqueName(
    Object.values(m.ceilingEdgeTypes).map((t) => t.name),
    name,
  );

/** Po změně šířky kaslíku musí z podhledu něco zbýt. */
function checked(m: Model, t: CeilingEdgeType): Model {
  if (usedBy(m, t.id).some((c) => !solvedCeiling(m, c.id)?.boards.length))
    fail('invalid', 'Kaslík je širší než podhled, zmenšete ho');
  return m;
}

export const edgeTypeCreate = defineCommand<EdgeFields & { kind: AnyEdgeKind }>({
  name: 'ceilingEdgeType.create',
  label: 'Nový druh hrany podhledu',
  description:
    'Založí druh hrany podhledu daného tvaru s vlastními mírami (ostatní výchozí). Použije ho ceiling.setEdge nebo ' +
    'ceiling.setWallEdge přes jeho id.',
  group: GROUP,
  examples: [{ kind: 'led', name: 'LED kaslík úzký', width: 80 }],
  params: S.object({ kind: S.enumOf(Object.keys(EDGE_KINDS), 'tvar hrany'), ...EDGE_FIELDS_SCHEMA }, [
    'kind',
  ]),
  run(model, p, ctx) {
    const { source: _s, ...plain } = edgeTypeFromLibrary(p.kind, ctx.newId());
    const t = edgeTypeWith(model, plain, p);
    return { model: putEdgeType(model, { ...t, name: freeName(model, t.name) }), created: [t.id] };
  },
});

export const edgeTypeUpdate = defineCommand<EdgeFields & { edgeTypeId: Id }>({
  name: 'ceilingEdgeType.update',
  label: 'Upravit druh hrany podhledu',
  description:
    'Změní míry, LED pásek, kolejnice nebo průřez druhu hrany; platí pro všechny hrany tohoto druhu v projektu. ' +
    'Které míry tvar má, vrací ceilingEdgeType.list (fields).',
  group: GROUP,
  examples: [{ edgeTypeId: 'EDGE_TYPE_ID', width: 120, light: { color: '2700' } }],
  params: S.object({ edgeTypeId: S.id, ...EDGE_FIELDS_SCHEMA }, ['edgeTypeId']),
  run(model, p) {
    const t = edgeTypeWith(model, edgeTypeOf(model, p.edgeTypeId), p);
    return { model: checked(putEdgeType(model, t), t) };
  },
});

export const edgeTypeDuplicate = defineCommand<{ edgeTypeId: Id; name?: string }>({
  name: 'ceilingEdgeType.duplicate',
  label: 'Kopie druhu hrany podhledu',
  description:
    'Zkopíruje druh hrany i s mírami. Kopii dá hraně ceiling.setEdge nebo ceiling.setWallEdge; míry se pak mění jen jí.',
  group: GROUP,
  params: S.object({ edgeTypeId: S.id, name: EDGE_FIELDS_SCHEMA.name }, ['edgeTypeId']),
  run(model, p, ctx) {
    const { source: _s, ...from } = edgeTypeOf(model, p.edgeTypeId);
    const t = { ...from, id: ctx.newId(), name: freeName(model, p.name?.trim() || `${from.name} (kopie)`) };
    return { model: putEdgeType(model, t), created: [t.id] };
  },
});

/** Podhled s jiným druhem hrany; `to` null = výchozí ukončení. */
function replaced(c: Ceiling, from: Id, to: Id | null): Ceiling {
  const swap = <T extends { edgeTypeId: Id }>(list: readonly T[] = []): T[] =>
    list.flatMap((u) => (u.edgeTypeId !== from ? [u] : to ? [{ ...u, edgeTypeId: to }] : []));
  return withWallEdges(withEdges(c, swap(c.edges)), swap(c.wallEdges));
}

export const edgeTypeDelete = defineCommand<{ edgeTypeId: Id; replacementId?: Id }>({
  name: 'ceilingEdgeType.delete',
  label: 'Smazat druh hrany podhledu',
  description:
    'Smaže druh hrany podhledu. Hrany, které ho mají, přejdou na náhradu replacementId, bez ní na rovné čelo (u stěny ' +
    'na zatmelení).',
  group: GROUP,
  params: S.object({ edgeTypeId: S.id, replacementId: S.id }, ['edgeTypeId']),
  run(model, p) {
    const t = edgeTypeOf(model, p.edgeTypeId);
    const to = p.replacementId ? edgeTypeOf(model, p.replacementId) : null;
    if (to?.id === t.id) fail('invalid', 'Náhrada musí být jiný druh');
    if (to && isWallKind(to.kind) !== isWallKind(t.kind))
      fail('invalid', 'Náhrada musí být stejného místa: mezi výškami, nebo u stěny');
    const m = putCeilings(
      model,
      usedBy(model, t.id).map((c) => replaced(c, t.id, to?.id ?? null)),
    );
    return { model: { ...m, ceilingEdgeTypes: omitIds(m.ceilingEdgeTypes, [t.id]) } };
  },
});

export const edgeTypePurgeUnused = defineCommand<Record<string, never>>({
  name: 'ceilingEdgeType.purgeUnused',
  label: 'Vyčistit nepoužité druhy hran podhledů',
  description: 'Smaže druhy hran podhledů, které žádný podhled nemá (jako Purge v Revitu).',
  group: GROUP,
  params: S.object({}, []),
  run(m) {
    const unused = Object.keys(m.ceilingEdgeTypes).filter((id) => !usedBy(m, id).length);
    return { model: { ...m, ceilingEdgeTypes: omitIds(m.ceilingEdgeTypes, unused) } };
  },
});
