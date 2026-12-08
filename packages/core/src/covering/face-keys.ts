// Klíče povrchů místnosti `wallId:strana…` (základ 14 – logicky, ne souřadnicí) po kopii stěn: klíč stěny,
// která má kopii, se přepíše na id kopie; ostatní klíče zůstanou.
import type { Id } from '../ids/index.ts';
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

/** Povrchy kopie místnosti: přepisy, plochy a počátky spárořezu míří na kopie stěn podle `map`. */
export function coveringsForCopies(c: RoomCoverings, map: ReadonlyMap<Id, Id>): RoomCoverings {
  const wallOverrides = rekey(c.wallOverrides, map);
  const wallRegions = rekey(c.wallRegions, map);
  const tileOrigins = rekey(c.tileOrigins, map);
  return {
    ...c,
    ...(wallOverrides && { wallOverrides }),
    ...(wallRegions && { wallRegions }),
    ...(tileOrigins && { tileOrigins }),
  };
}
