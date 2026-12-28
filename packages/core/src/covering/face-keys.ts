// Klíče povrchů místnosti `wallId:strana…` (základ 14 – logicky, ne souřadnicí) po kopii stěn: klíč stěny,
// která má kopii, se přepíše na id kopie; ostatní klíče zůstanou.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { putRooms } from '../model/update.ts';
import type { RoomCoverings } from './types.ts';

function rekey<T>(
  rec: Readonly<Record<string, T>> | undefined,
  map: ReadonlyMap<Id, Id>,
): Record<string, T> | undefined {
  if (!rec) return undefined;
  return Object.fromEntries(
    Object.entries(rec).map(([key, v]) => {
      const i = key.indexOf(':');
      const to = i > 0 ? map.get(key.slice(0, i)) : undefined;
      return [to ? to + key.slice(i) : key, v];
    }),
  );
}

/** Povrchy kopie místnosti: přepisy, dělení ploch a počátky spárořezu míří na kopie stěn podle `map`. */
export function coveringsForCopies(c: RoomCoverings, map: ReadonlyMap<Id, Id>): RoomCoverings {
  const wallOverrides = rekey(c.wallOverrides, map);
  const divisions = rekey(c.divisions, map);
  const tileOrigins = rekey(c.tileOrigins, map);
  return {
    ...c,
    ...(wallOverrides && { wallOverrides }),
    ...(divisions && { divisions }),
    ...(tileOrigins && { tileOrigins }),
  };
}

/** Povrchy místnosti bez klíčů stěn, pro které platí `gone`; beze změny vrací tutéž hodnotu. */
export function coveringsWithoutWalls(c: RoomCoverings, gone: (wallId: Id) => boolean): RoomCoverings {
  let next = c;
  for (const field of ['wallOverrides', 'divisions', 'tileOrigins'] as const) {
    const all = Object.entries(c[field] ?? {});
    const kept = all.filter(([key]) => !key.includes(':') || !gone(key.slice(0, key.indexOf(':'))));
    if (kept.length === all.length) continue;
    const { [field]: _old, ...rest } = next;
    next = kept.length ? { ...rest, [field]: Object.fromEntries(kept) } : rest;
  }
  return next;
}

/** Místnosti bez povrchů smazaných stěn (nález 27-4). */
export function dropWallCoverings(m: Model, gone: ReadonlySet<Id>): Model {
  const changed = Object.values(m.rooms).flatMap((r) => {
    const coverings = r.coverings && coveringsWithoutWalls(r.coverings, (id) => gone.has(id));
    return coverings && coverings !== r.coverings ? [{ ...r, coverings }] : [];
  });
  return changed.length ? putRooms(m, changed) : m;
}
