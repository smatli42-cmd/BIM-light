// Příkazy: typy desek (D1) – kopie, úpravy (název, značka, skladba, nosná, funkce), smazání.
// Skladba typu desky je sdílená položka projektu (koncepce rozhraní 11a); musí být „pro desku“.
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { nextTypeMark } from '../../model/next-mark.ts';
import { uniqueName } from '../../model/unique-name.ts';
import { putElements } from '../../model/update.ts';
import { allSlabs, slabTypeUsage } from '../../slab/queries.ts';
import { SLAB_FUNCTIONS, type SlabFunction, type SlabType } from '../../slab/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { assertFreeName } from '../type-names.ts';
import { slabTypeOf } from './shared.ts';

const put = (m: Model, t: SlabType): Model => ({ ...m, slabTypes: { ...m.slabTypes, [t.id]: t } });

function checkComposition(m: Model, id: Id) {
  const c = m.compositions[id] ?? fail('not-found', `Skladba ${id} neexistuje`);
  if (!c.use.slab) fail('invalid', `Skladba „${c.name}“ není určená pro desku`);
}

/** Kopie skladby typu pod volným id a názvem „… – kopie“ (pro vlastní skladbu duplikátu). */
function copyComposition(m: Model, id: Id, name: string, newId: () => Id): { model: Model; id: Id } {
  const c = m.compositions[id] ?? fail('not-found', `Skladba ${id} neexistuje`);
  const copy = { ...c, id: newId(), name };
  return { model: { ...m, compositions: { ...m.compositions, [copy.id]: copy } }, id: copy.id };
}

/** Desky `ids` (vždy typu `from`) přejdou na typ `to`. */
function reassigned(m: Model, ids: readonly Id[], from: SlabType, to: Id): Model {
  const slabs = allSlabs(m).filter((s) => ids.includes(s.id) && s.typeId === from.id);
  if (slabs.length !== new Set(ids).size) fail('invalid-params', `Některá deska není typu „${from.name}“`);
  return putElements(
    m,
    slabs.map((s) => ({ ...s, typeId: to })),
  );
}

interface DuplicateParams {
  typeId: Id;
  name?: string;
  mark?: string;
  ownComposition?: boolean;
  slabIds?: Id[];
}

export const slabTypeDuplicate = defineCommand<DuplicateParams>({
  name: 'slabType.duplicate',
  label: 'Duplikovat typ desky',
  description:
    'Vytvoří kopii typu desky. Bez ownComposition sdílí kopie stejnou skladbu (úprava vrstev platí pro oba); ' +
    's ownComposition: true dostane vlastní kopii skladby (jako Duplikovat v editoru typů). Kopie nemá ' +
    'odkaz na knihovnu. Obsazený název dostane číslo; mark = značka kopie (jinak další volná); slabIds = desky tohoto typu, které rovnou přejdou ' +
    'na kopii („upravit jen kopii“).',
  group: 'Typ desky',
  params: S.object(
    {
      typeId: S.id,
      name: { type: 'string' },
      mark: { type: 'string' },
      ownComposition: { type: 'boolean', description: 'vlastní kopie skladby' },
      slabIds: { type: 'array', items: S.id, description: 'desky typu, které přejdou na kopii' },
    },
    ['typeId'],
  ),
  run(model, p, ctx) {
    const { source: _s, ...t } = slabTypeOf(model, p.typeId);
    const all = Object.values(model.slabTypes);
    const name = uniqueName(
      all.map((x) => x.name),
      p.name ?? `${t.name} – kopie`,
    );
    const own = p.ownComposition ? copyComposition(model, t.compositionId, name, ctx.newId) : null;
    const copy: SlabType = {
      ...t,
      id: ctx.newId(),
      name,
      mark:
        p.mark ??
        nextTypeMark(
          all.map((x) => x.mark),
          t.mark,
        ),
      compositionId: own?.id ?? t.compositionId,
    };
    const m = put(own?.model ?? model, copy);
    return { model: p.slabIds ? reassigned(m, p.slabIds, t, copy.id) : m, created: [copy.id] };
  },
});

export interface SlabTypeUpdateParams {
  typeId: Id;
  name?: string;
  mark?: string;
  compositionId?: Id;
  loadBearing?: boolean;
  slabFunction?: SlabFunction;
  upturn?: number;
  walkable?: boolean;
}

export const slabTypeUpdate = defineCommand<SlabTypeUpdateParams>({
  name: 'slabType.update',
  label: 'Upravit typ desky',
  description:
    'Změní typ desky: název (obsazený jiným typem odmítne), značku (např. D1, P1), skladbu (compositionId, musí být „pro desku“; ' +
    'změní tloušťku všech desek typu), nosná, výchozí funkci nových desek. Plochá střecha: upturn = ' +
    'vytažení hydroizolace po líci atiky nad povrch střechy (mm, výchozí 150), walkable = pochozí střecha ' +
    '(kontrola chce atiku nebo zábradlí aspoň 1000 mm nad povrchem).',
  group: 'Typ desky',
  params: S.object(
    {
      typeId: S.id,
      name: { type: 'string' },
      mark: { type: 'string' },
      compositionId: S.id,
      loadBearing: { type: 'boolean' },
      slabFunction: S.enumOf(SLAB_FUNCTIONS, 'výchozí funkce'),
      upturn: S.number('vytažení hydroizolace nad povrch (mm)', { minimum: 0, maximum: 2000 }),
      walkable: { type: 'boolean' },
    },
    ['typeId'],
  ),
  run(model, { typeId, ...p }) {
    const t = slabTypeOf(model, typeId);
    if (p.name !== undefined && !p.name.trim()) fail('invalid', 'Název typu nesmí být prázdný');
    if (p.compositionId) checkComposition(model, p.compositionId);
    const next = { ...t, ...p };
    assertFreeName(model.slabTypes, t, next);
    return { model: put(model, next) };
  },
});

export const slabTypeDelete = defineCommand<{ typeId: Id; replacementId?: Id }>({
  name: 'slabType.delete',
  label: 'Smazat typ desky',
  description:
    'Smaže typ desky (skladba zůstane v projektu). Používají-li ho desky, je nutná náhrada replacementId: desky ' +
    'dostanou náhradní typ, jejich horní líc zůstane. Bez náhrady se smazání odmítne.',
  group: 'Typ desky',
  params: S.object({ typeId: S.id, replacementId: S.id }, ['typeId']),
  run(model, p) {
    const t = slabTypeOf(model, p.typeId);
    const n = slabTypeUsage(model, t.id);
    if (n && !p.replacementId) fail('invalid', `Typ „${t.name}“ používá ${n} desek; zvol náhradu`);
    if (p.replacementId === t.id) fail('invalid', 'Náhrada musí být jiný typ');
    const ids = allSlabs(model).flatMap((s) => (s.typeId === t.id ? [s.id] : []));
    const m = p.replacementId ? reassigned(model, ids, t, slabTypeOf(model, p.replacementId).id) : model;
    const { [t.id]: _gone, ...slabTypes } = m.slabTypes;
    return { model: { ...m, slabTypes } };
  },
});
