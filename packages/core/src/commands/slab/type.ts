// Příkazy: typy desek (D1) – kopie, úpravy (název, značka, skladba, nosná, funkce), smazání.
// Skladba typu desky je sdílená položka projektu (koncepce rozhraní 11a); musí být „pro desku“.
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { slabTypeUsage } from '../../slab/queries.ts';
import { SLAB_FUNCTIONS, type SlabFunction, type SlabType } from '../../slab/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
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

export const slabTypeDuplicate = defineCommand<{ typeId: Id; name?: string; ownComposition?: boolean }>({
  name: 'slabType.duplicate',
  label: 'Duplikovat typ desky',
  description:
    'Vytvoří kopii typu desky. Bez ownComposition sdílí kopie stejnou skladbu (úprava vrstev platí pro oba); ' +
    's ownComposition: true dostane vlastní kopii skladby (jako Duplikovat v editoru typů). Kopie nemá ' +
    'odkaz na knihovnu.',
  group: 'Typ desky',
  params: S.object(
    {
      typeId: S.id,
      name: { type: 'string' },
      ownComposition: { type: 'boolean', description: 'vlastní kopie skladby' },
    },
    ['typeId'],
  ),
  run(model, p, ctx) {
    const { source: _s, ...t } = slabTypeOf(model, p.typeId);
    const name = p.name ?? `${t.name} – kopie`;
    const own = p.ownComposition ? copyComposition(model, t.compositionId, name, ctx.newId) : null;
    const copy: SlabType = { ...t, id: ctx.newId(), name, compositionId: own?.id ?? t.compositionId };
    return { model: put(own?.model ?? model, copy), created: [copy.id] };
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
    'Změní typ desky: název, značku (např. D1, P1), skladbu (compositionId, musí být „pro desku“; ' +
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
    return { model: put(model, { ...t, ...p }) };
  },
});

export const slabTypeDelete = defineCommand<{ typeId: Id }>({
  name: 'slabType.delete',
  label: 'Smazat typ desky',
  description: 'Smaže typ desky, který žádná deska nepoužívá (skladba zůstane v projektu).',
  group: 'Typ desky',
  params: S.object({ typeId: S.id }, ['typeId']),
  run(model, p) {
    const t = slabTypeOf(model, p.typeId);
    const n = slabTypeUsage(model, t.id);
    if (n) fail('invalid', `Typ „${t.name}“ používá ${n} desek`);
    const { [t.id]: _gone, ...slabTypes } = model.slabTypes;
    return { model: { ...model, slabTypes } };
  },
});
