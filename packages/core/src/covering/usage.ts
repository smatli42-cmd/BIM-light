// Použití typu úpravy povrchu v místnostech (prvky stavby 9): kolik místností typ používá (zóny, přepisy
// stěn, díly dělení ploch, podlaha, strop) a náhrada typu v přiřazení – pro smazání s náhradou (jako materiál, Revit Purge).
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { Room } from '../room/types.ts';
import type { CoveringPlace, CoveringZone, RoomCoverings } from './types.ts';

const zonesUse = (zs: readonly CoveringZone[] | undefined, id: Id) => !!zs?.some((z) => z.typeId === id);
const regionsUse = (c: RoomCoverings, id: Id) =>
  Object.values(c.divisions ?? {}).some((d) => d.parts?.some((p) => p.typeId === id));
const wallUse = (c: RoomCoverings, id: Id) =>
  zonesUse(c.wallZones, id) ||
  Object.values(c.wallOverrides ?? {}).some((zs) => zonesUse(zs, id)) ||
  regionsUse(c, id);

/** Kolik úprav má místnost přiřazených (zóny a přepisy stěn, díly dělení, podlaha, strop). */
export function roomFinishCount(c: RoomCoverings | undefined): number {
  if (!c) return 0;
  const zones = [
    ...(c.wallZones ?? []),
    ...Object.values(c.wallOverrides ?? {}).flat(),
    ...Object.values(c.divisions ?? {}).flatMap((d) => d.parts ?? []),
  ];
  return zones.filter((z) => z.typeId).length + (c.floor ? 1 : 0) + (c.ceiling ? 1 : 0);
}

/** Používá místnost typ úpravy? */
export function roomUsesCoveringType(c: RoomCoverings | undefined, id: Id): boolean {
  if (!c) return false;
  return c.floor === id || c.ceiling === id || wallUse(c, id);
}

/** Počet místností, které typ úpravy používají. */
export const coveringTypeUsage = (m: Model, id: Id): number =>
  Object.values(m.rooms).filter((r) => roomUsesCoveringType(r.coverings, id)).length;

/** Místnost s typem `id` nahrazeným typem `by` (null = bez úpravy); zóny zůstanou. */
export function replaceCoveringType(r: Room, id: Id, by: Id | null): Room {
  const c = r.coverings;
  if (!c || !roomUsesCoveringType(c, id)) return r;
  const zones = <T extends { typeId: Id | null }>(zs: readonly T[]) =>
    zs.map((z) => (z.typeId === id ? { ...z, typeId: by } : z));
  return {
    ...r,
    coverings: {
      ...c,
      ...(c.wallZones && { wallZones: zones(c.wallZones) }),
      ...(c.wallOverrides && {
        wallOverrides: Object.fromEntries(Object.entries(c.wallOverrides).map(([k, v]) => [k, zones(v)])),
      }),
      ...(c.divisions && {
        divisions: Object.fromEntries(
          Object.entries(c.divisions).map(([k, v]) => [k, { ...v, parts: zones(v.parts ?? []) }]),
        ),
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
    if (wallUse(c, id)) out.add('wall');
  }
  return out;
}
