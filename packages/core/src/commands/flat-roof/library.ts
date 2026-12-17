// Příkaz: načíst vzor skladby ploché střechy jako typ desky (plocha-strecha P4, Rozhodl Code P4 3). Typ
// i skladba jsou kopie s odkazem na původ (základ 21); chybějící materiály se doplní z knihovny materiálů.
import type { Composition } from '../../composition/types.ts';
import { FLAT_ROOF_LIBRARY, FLAT_ROOF_LIBRARY_ID, flatRoofTemplate } from '../../flat-roof/library.ts';
import type { Model } from '../../model/types.ts';
import type { SlabType } from '../../slab/types.ts';
import type { WallLayer } from '../../wall-type/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { ensureMaterial } from '../wall-type/load.ts';

/** Volný název typu desky („Název (2)“…). */
function freeSlabTypeName(m: Model, name: string): string {
  const taken = new Set(Object.values(m.slabTypes).map((t) => t.name));
  let n = name;
  for (let i = 2; taken.has(n); i++) n = `${name} (${i})`;
  return n;
}

export const slabTypeLoad = defineCommand<{ key: string }>({
  name: 'slabType.load',
  label: 'Načíst skladbu střechy ze vzoru',
  description:
    'Načte vzor skladby ploché střechy (klíč z slabType.library) jako typ desky s funkcí Střecha a vlastní ' +
    'skladbou (spádová a vyrovnávací vrstva podle vzoru). Chybějící materiály doplní z knihovny materiálů. ' +
    'Druhé načtení téhož vzoru je chyba.',
  group: 'Plochá střecha',
  params: S.object(
    {
      key: S.enumOf(
        FLAT_ROOF_LIBRARY.map((t) => t.key),
        'klíč vzoru v knihovně',
      ),
    },
    ['key'],
  ),
  run(model, p, ctx) {
    const item = flatRoofTemplate(p.key) ?? fail('not-found', `Vzor ${p.key} není v knihovně`);
    if (Object.values(model.slabTypes).some((t) => t.source?.itemId === p.key))
      fail('invalid', `Typ „${item.name}“ už v projektu je`);
    let m = model;
    const layers: WallLayer[] = item.layers.map(({ material, ...l }) => {
      const r = ensureMaterial(m, material, ctx.newId);
      m = r.model;
      return { ...l, materialId: r.id, extendTop: 0, extendBottom: 0 };
    });
    const name = freeSlabTypeName(m, item.name);
    const composition: Composition = {
      id: ctx.newId(),
      name,
      layers,
      use: { wall: false, slab: true, roof: false },
    };
    const type: SlabType = {
      id: ctx.newId(),
      name,
      mark: item.mark,
      slabFunction: 'roof',
      compositionId: composition.id,
      loadBearing: item.loadBearing,
      source: { libraryId: FLAT_ROOF_LIBRARY_ID, itemId: item.key, version: 1 },
    };
    const next = {
      ...m,
      compositions: { ...m.compositions, [composition.id]: composition },
      slabTypes: { ...m.slabTypes, [type.id]: type },
    };
    return { model: next, created: [type.id] };
  },
});
