// Použití typu úpravy povrchu v místnostech (prvky stavby 9): kolik místností typ používá (zóny, přepisy
// stěn, podlaha, strop) a náhrada typu v přiřazení – pro smazání s náhradou (jako materiál, Revit Purge).
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { Room } from '../room/types.ts';
import type { CoveringPlace, CoveringZone, RoomCoverings } from './types.ts';

const zonesUse = (zs: readonly CoveringZone[] | undefined, id: Id) => !!zs?.some((z) => z.typeId === id);

/** Používá místnost typ úpravy? */
export function roomUsesCoveringType(c: RoomCoverings | undefined, id: Id): boolean {
  if (!c) return false;
  if (c.floor === id || c.ceiling === id || zonesUse(c.wallZones, id)) return true;
  return Object.values(c.wallOverrides ?? {}).some((zs) => zonesUse(zs, id));
}

/** Počet místností, které typ úpravy používají. */
export const coveringTypeUsage = (m: Model, id: Id): number =>
  Object.values(m.rooms).filter((r) => roomUsesCoveringType(r.coverings, id)).length;

/** Místnost s typem `id` nahrazeným typem `by` (null = bez úpravy); zóny zůstanou. */
export function replaceCoveringType(r: Room, id: Id, by: Id | null): Room {
  const c = r.coverings;
  if (!c || !roomUsesCoveringType(c, id)) return r;
  const zones = (zs: readonly CoveringZone[]) => zs.map((z) => (z.typeId === id ? { ...z, typeId: by } : z));
  return {
    ...r,
    coverings: {
      ...c,
      ...(c.wallZones && { wallZones: zones(c.wallZones) }),
      ...(c.wallOverrides && {
        wallOverrides: Object.fromEntries(Object.entries(c.wallOverrides).map(([k, v]) => [k, zones(v)])),
      }),
      ...(c.floor === id && { floor: by }),
      ...(c.ceiling === id && { ceiling: by }),
    },
  };
}

/** Místa (stěna / podlaha / strop), kde typ místnosti modelu používají. */
export function coveringTypePlaces(m: Model, id: Id): Set<CoveringPlace> {
  const out = new Set<CoveringPlace>();
  for (const r of Object.values(m.rooms)) {
    const c = r.coverings;
    if (!c) continue;
    if (c.floor === id) out.add('floor');
    if (c.ceiling === id) out.add('ceiling');
    if (zonesUse(c.wallZones, id) || Object.values(c.wallOverrides ?? {}).some((zs) => zonesUse(zs, id)))
      out.add('wall');
  }
  return out;
}
