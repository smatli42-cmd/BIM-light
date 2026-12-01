// Výchozí typ stropu podkroví (pokyn uživatele 2026-12-01): stejné vrstvy jako střecha R1 bez krytiny
// a jejího podkladu (latě, kontralatě, pojistná hydroizolace) – odspodu SDK, parozábrana, krokve s izolací.
// Materiály se vezmou z projektu podle jména (z knihovny střech); nový projekt i migrace 62 → 63.
import type { Composition } from '../composition/types.ts';
import type { Id } from '../ids/index.ts';
import type { Material } from '../material/types.ts';
import type { SlabType } from '../slab/types.ts';
import { SLAB_TYPE_LIBRARY_ID } from '../slab/library.ts';
import type { LayerFunction, WallLayer } from '../wall-type/types.ts';

type Obj = Record<string, unknown>;

export const CEILING_TYPE_ID = 'slab-type-ceiling-attic';
export const CEILING_COMPOSITION_ID = 'slab-ceiling-attic';

const LAYERS: readonly (readonly [string, number, LayerFunction])[] = [
  ['Sádrokarton', 13, 'finish'],
  ['Parozábrana', 1, 'insulation'],
  ['Krokve s tepelnou izolací', 200, 'core'],
];

/** Doplní typ Strop podkroví a jeho skladbu (co projekt má, zůstane; bez materiálů střech nic). */
export function withCeilingType<T extends Obj>(data: T): T {
  const types = (data['slabTypes'] ?? {}) as Record<Id, SlabType>;
  if (types[CEILING_TYPE_ID]) return data;
  const mats = Object.values((data['materials'] ?? {}) as Record<Id, Material>);
  const layers: WallLayer[] = [];
  for (const [name, thickness, fn] of LAYERS) {
    const m = mats.find((x) => x.name === name);
    if (!m) return data;
    layers.push({ materialId: m.id, thickness, function: fn, extendTop: 0, extendBottom: 0 });
  }
  const composition: Composition = {
    id: CEILING_COMPOSITION_ID,
    name: 'Strop podkroví, krokve s izolací',
    layers,
    use: { wall: false, slab: true, roof: false },
  };
  const type: SlabType = {
    id: CEILING_TYPE_ID,
    name: 'Strop podkroví, krokve s izolací',
    mark: 'S1',
    slabFunction: 'ceiling',
    compositionId: CEILING_COMPOSITION_ID,
    loadBearing: true,
    source: { libraryId: SLAB_TYPE_LIBRARY_ID, itemId: 'ceiling-attic-214', version: 1 },
  };
  const compositions = (data['compositions'] ?? {}) as Record<Id, Composition>;
  return {
    ...data,
    slabTypes: { ...types, [type.id]: type },
    compositions: { ...compositions, [composition.id]: composition },
  };
}

/** 62 → 63: typ Strop podkroví (funkce desky „ceiling“, napojení stropu na střechu). */
export const projectV62toV63 = (data: Obj): Obj => withCeilingType(data);
