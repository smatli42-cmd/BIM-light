// Kopie prvků zkopírovaných společně drží pohromadě (RD-31): vazba kopie na prvek, který se kopíroval s ní
// (vršek stěny k desce, stěna a strop ke střeše, hrana desky ke stěně, předmět na pracovní desce), míří na
// jeho kopii, ne na originál. Bez toho by úprava originálu měnila kopii a smazání originálu ji rozpojilo.
import { dropFarRoofs } from '../commands/wall/carried.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { mirroredEdge } from '../roof/rehost.ts';
import { findRoof } from '../roof/queries.ts';
import { updateItems, type ModelItem } from '../rules/items.ts';
import type { CopyMaps } from './types.ts';

/** Text s id podle `map`; id smí být i část klíče nebo odkazu (`<stěna>:ref`, `opening:<otvor>:left`). */
const mappedText = (text: string, map: ReadonlyMap<Id, Id>): string =>
  text.includes(':')
    ? text
        .split(':')
        .map((x) => map.get(x) ?? x)
        .join(':')
    : (map.get(text) ?? text);

/** Hodnota s id nahrazenými podle `map` (i v klíčích a vnořených seznamech); beze změny vrací tutéž hodnotu. */
export function mappedIds<T>(value: T, map: ReadonlyMap<Id, Id>): T {
  if (typeof value === 'string') return mappedText(value, map) as T;
  if (Array.isArray(value)) {
    const next = value.map((x: unknown) => mappedIds(x, map));
    return next.some((x, i) => x !== value[i]) ? (next as T) : value;
  }
  if (!value || typeof value !== 'object') return value;
  const was = Object.entries(value) as [string, unknown][];
  const next = was.map(([k, v]) => [mappedText(k, map), mappedIds(v, map)] as const);
  const same = next.every(([k, v], i) => k === was[i]?.[0] && v === was[i][1]);
  return same ? value : (Object.fromEntries(next) as T);
}

/** Roviny střechy, na které je strop napojený, mají po zrcadlení střechy opačné pořadí. */
function mirroredJoin(m: Model, it: ModelItem, map: ReadonlyMap<Id, Id>): ModelItem['record'] {
  if (it.kind !== 'slab' || !it.record.roofJoin || !map.has(it.record.roofJoin.roofId)) return it.record;
  const n = findRoof(m, it.record.roofJoin.roofId)?.outline.length ?? 0;
  const planes = it.record.roofJoin.planes.map((p) => (n ? mirroredEdge(p, n) : p));
  return { ...it.record, roofJoin: { ...it.record.roofJoin, planes } };
}

/** Kopie (hodnoty map) s vazbami na společně zkopírované prvky; `mirrored[i]` = i-tá kopie je zrcadlená. */
export function relinkCopies(model: Model, maps: CopyMaps, mirrored: readonly boolean[] = []): Model {
  let m = model;
  maps.forEach((map, i) => {
    m = updateItems(m, map.values(), (it) =>
      mappedIds(mirrored[i] ? mirroredJoin(m, it, map) : it.record, map),
    );
  });
  return dropFarRoofs(
    m,
    maps.flatMap((map) => [...map.values()]),
  );
}
