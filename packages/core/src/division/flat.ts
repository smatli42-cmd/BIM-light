// Dělení podlahy a stropu (návrh dělení ploch D3): plocha = obálka obrysu v rovině plochy (podlaha u = x,
// v = y; strop zespodu v = −y). Vazby čar jako u líce: svislá od levého / pravého okraje obálky (start / end),
// vodorovná od spodního / horního (floor / ceiling). Díly se ořezávají obrysem místnosti (L, U).
import { flatShape, type FlatPlace } from '../covering/flat-shape.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { Room } from '../room/types.ts';
import type { RunExtent } from './segments.ts';

export const FLAT_KEYS: readonly FlatPlace[] = ['floor', 'ceiling'];

export const isFlatKey = (key: string): key is FlatPlace => key === 'floor' || key === 'ceiling';

/** Rozměry plochy podlahy / stropu pro dělení (jeden úsek, jedna zóna); null u neuzavřené místnosti. */
export function flatExtent(model: Model, room: Room, place: FlatPlace): RunExtent | null {
  const s = flatShape(model, room, place);
  if (!s || s.poly.outer.length < 3) return null;
  const xs = s.poly.outer.map((p) => p.x);
  const ys = s.poly.outer.map((p) => p.y);
  const box = { u0: Math.min(...xs), v0: Math.min(...ys), u1: Math.max(...xs), v1: Math.max(...ys) };
  return boxExtent(box, flatTypeId(room, place));
}

/** Typ celé podlahy / stropu (zóna 0 dělení). */
export const flatTypeId = (room: Room, place: FlatPlace): Id | null =>
  (place === 'floor' ? room.coverings?.floor : room.coverings?.ceiling) ?? null;

/** Rozměry dělení z obálky v rovině plochy (stejné pro příkazy i panel výkresu obkladu). */
export function boxExtent(
  b: { u0: number; v0: number; u1: number; v1: number },
  typeId: Id | null,
): RunExtent {
  return {
    uo: b.u0,
    vo: b.v0,
    length: b.u1 - b.u0,
    vb: b.v0,
    vt: b.v1,
    bands: [{ index: 0, typeId, v0: b.v0, v1: b.v1 }],
  };
}
