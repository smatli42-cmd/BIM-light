// Kam až napojená stěna sahá pro tu, která o ni končí (fronta zkoušky podkroví 1. 1. 2027, body 3 a 9): příčka končí
// u zdi i tam, kde nad zdivem pokračuje jen izolace nebo obklad vytažený nad vršek. V rohu (boční zeď vikýře a čelo) se
// nad zdivem potkají dál jen tyto vrstvy a nosná vrstva skončí u vnitřního líce zdiva (junction/bare.ts).
import { cornerArms } from '../junction/bare.ts';
import { endNode } from '../junction/nodes.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { layeredTop, wallHeight } from '../wall-height/resolve.ts';
import { crownAtGable } from '../wall-roof/attach.ts';
import { footBeside } from '../wall-roof/corner-foot.ts';
import { plateZone } from '../wall-roof/plate-zone.ts';
import type { Wall } from './types.ts';

/** Končí `wall` o bok stěny `hostId` (napojení T)? */
const endsAt = (model: Model, wall: Wall, hostId: Id): boolean =>
  (['start', 'end'] as const).some((e) => {
    const n = endNode(model, wall.id, e);
    return n.kind === 'tee' && n.hostId === hostId;
  });

/** Spodek stěny `other` (mm nad ±0), jak ho vidí napojená stěna `wall`: stěna na střeše začíná až na ní (boční zeď vikýře). */
export const bottomBeside = (model: Model, other: Wall, wall: Wall): number =>
  Math.max(wallHeight(model, other).bottom, footBeside(model, other, wall) ?? -Infinity);

/** Vršek stěny `other` (mm nad ±0), jak ho vidí napojená stěna `wall`. */
export function topBeside(model: Model, other: Wall, wall: Wall): number {
  const h = wallHeight(model, other);
  const crown = crownAtGable(model, other, wall.id);
  if (crown !== null) return crown;
  if (h.roofTop || !endsAt(model, wall, other.id)) return h.top;
  return layeredTop(h);
}

/**
 * Kam až (mm nad ±0) sahají v rohu s `wall` vrstvy stěny `other` vytažené nad její zdivo; null = nic nad ním nepokračuje
 * nebo nejde o roh dvou stěn.
 */
export function bareTop(model: Model, other: Wall, wall: Wall): number | null {
  const h = wallHeight(model, other);
  const top = layeredTop(h);
  if (h.roofTop || top <= h.top + 1 || crownAtGable(model, other, wall.id) !== null) return null;
  const corner = (['start', 'end'] as const).some(
    (e) => cornerArms(model, wall.id, e)?.other.wall.id === other.id,
  );
  return corner ? top : null;
}

/** Ze stěn `ids` ty, jejichž vrstvy vně nosné jdou nad korunu až pod bednění (zeď pod pozednicí). */
export const cladOver = (model: Model, ids: readonly Id[]): Id[] =>
  ids.filter((id) => plateZone(model, model.elements[id] as Wall)?.outer);
