// Sousední pozemky podle společné hranice s řešenými (navrh-situace 6.6): program je nabídne, označí je uživatel.
import type { Id } from '../ids/index.ts';
import type { Parcel, Site } from '../terrain/types.ts';
import { sharedLength } from './geometry.ts';

/** Kratší společná hranice je nepřesnost mapy, ne soused (m). */
const MIN_SHARED = 0.3;

let last: { parcels: readonly Parcel[]; ids: readonly Id[] } | null = null;

/** Neoznačené parcely, které mají společnou hranici s řešeným pozemkem. */
export function suggestedNeighbours(site: Site | undefined): readonly Id[] {
  const parcels = site?.parcels ?? [];
  if (last?.parcels === parcels) return last.ids;
  const own = parcels.filter((p) => p.role === 'subject');
  const ids = own.length
    ? parcels
        .filter((p) => !p.role && own.some((o) => sharedLength(o.rings, p.rings) >= MIN_SHARED))
        .map((p) => p.id)
    : [];
  last = { parcels, ids };
  return ids;
}
