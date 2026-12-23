// Kopie prvků zkopírovaných společně drží pohromadě (RD-31): vazba kopie na prvek, který se kopíroval s ní
// (vršek stěny k desce, stěna a strop ke střeše, hrana desky ke stěně, předmět na pracovní desce), míří na
// jeho kopii, ne na originál. Bez toho by úprava originálu měnila kopii a smazání originálu ji rozpojilo.
import { dropFarRoofs } from '../commands/wall/carried.ts';
import { coveringsForCopies } from '../covering/face-keys.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { mirroredEdge } from '../roof/rehost.ts';
import { findRoof } from '../roof/queries.ts';
import { updateItems, type ModelItem } from '../rules/items.ts';
import type { CopyMaps } from './types.ts';

/** Hodnota s id nahrazenými podle `map` (vnořené objekty a seznamy); beze změny vrací tutéž hodnotu. */
export function mappedIds<T>(value: T, map: ReadonlyMap<Id, Id>): T {
  if (typeof value === 'string') return (map.get(value) ?? value) as T;
  if (Array.isArray(value)) {
    const next = value.map((x: unknown) => mappedIds(x, map));
    return next.some((x, i) => x !== value[i]) ? (next as T) : value;
  }
  if (!value || typeof value !== 'object') return value;
  const entries = Object.entries(value).map(([k, v]) => [k, mappedIds(v as unknown, map)] as const);
  const same = entries.every(([k, v]) => v === (value as Record<string, unknown>)[k]);
  return same ? value : (Object.fromEntries(entries) as T);
}

/** Roviny střechy, na které je strop napojený, mají po zrcadlení střechy opačné pořadí. */
function mirroredJoin(m: Model, it: ModelItem, map: ReadonlyMap<Id, Id>): ModelItem['record'] {
  if (it.kind !== 'slab' || !it.record.roofJoin || !map.has(it.record.roofJoin.roofId)) return it.record;
  const n = findRoof(m, it.record.roofJoin.roofId)?.outline.length ?? 0;
  const planes = it.record.roofJoin.planes.map((p) => (n ? mirroredEdge(p, n) : p));
  return { ...it.record, roofJoin: { ...it.record.roofJoin, planes } };
}

function relinked(m: Model, it: ModelItem, map: ReadonlyMap<Id, Id>, mirrored: boolean): ModelItem['record'] {
  const rec = mirrored ? mirroredJoin(m, it, map) : it.record;
  const next = mappedIds(rec, map);
  if (it.kind !== 'room' || !it.record.coverings) return next;
  return { ...(next as typeof it.record), coverings: coveringsForCopies(it.record.coverings, map) };
}

/** Kopie (hodnoty map) s vazbami na společně zkopírované prvky; `mirrored[i]` = i-tá kopie je zrcadlená. */
export function relinkCopies(model: Model, maps: CopyMaps, mirrored: readonly boolean[] = []): Model {
  let m = model;
  maps.forEach((map, i) => {
    m = updateItems(m, map.values(), (it) => relinked(m, it, map, mirrored[i] ?? false));
  });
  return dropFarRoofs(
    m,
    maps.flatMap((map) => [...map.values()]),
  );
}
