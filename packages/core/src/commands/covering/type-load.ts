// Načtení typu úpravy povrchu z knihovny (prvky stavby 9, základ 21): kopie s odkazem na původ; materiál
// se vezme z projektu (stejný původ, nebo stejné jméno), jinak se doplní kopie z knihovny úprav.
import { COVERING_MATERIALS, COVERING_TYPE_LIBRARY } from '../../covering/library.ts';
import type { CoveringType } from '../../covering/types.ts';
import type { Id, IdGenerator } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { putMaterial } from '../material/shared.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

function ensureMaterial(model: Model, key: Id | null, newId: IdGenerator): { model: Model; id: Id | null } {
  const lib = COVERING_MATERIALS.find((m) => m.id === key);
  if (!lib) return { model, id: null };
  const found = Object.values(model.materials).find(
    (m) => m.source?.itemId === lib.id || m.name === lib.name,
  );
  if (found) return { model, id: found.id };
  const id = model.materials[lib.id] ? newId() : lib.id;
  return { model: putMaterial(model, { ...lib, id }), id };
}

function freeName(m: Model, base: string): string {
  const names = new Set(Object.values(m.coveringTypes).map((t) => t.name));
  let name = base;
  for (let i = 2; names.has(name); i++) name = `${base} ${i}`;
  return name;
}

export const coveringTypeLoad = defineCommand<{ key: string }>({
  name: 'coveringType.load',
  label: 'Načíst typ úpravy z knihovny',
  description:
    'Načte typ úpravy povrchu z knihovny úprav (klíč = itemId, např. cov-ceiling-grid-600 = kazetový ' +
    'podhled 600×600, cov-skim-grey = stěrka) do projektu jako kopii s odkazem na původ; vrací id typu.',
  group: 'Povrchy',
  params: S.object(
    {
      key: S.enumOf(
        COVERING_TYPE_LIBRARY.map((t) => t.id),
        'klíč typu v knihovně úprav',
      ),
    },
    ['key'],
  ),
  run(model, p, ctx) {
    const item =
      COVERING_TYPE_LIBRARY.find((t) => t.id === p.key) ?? fail('not-found', `${p.key} není v knihovně`);
    if (Object.values(model.coveringTypes).some((t) => t.source?.itemId === p.key))
      fail('invalid', `Typ „${item.name}“ už v projektu je`);
    const mat = ensureMaterial(model, item.materialId, ctx.newId);
    const id = model.coveringTypes[item.id] ? ctx.newId() : item.id;
    const type: CoveringType = { ...item, id, name: freeName(mat.model, item.name), materialId: mat.id };
    return {
      model: { ...mat.model, coveringTypes: { ...mat.model.coveringTypes, [id]: type } },
      created: [id],
    };
  },
});
