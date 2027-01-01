// Líc fasády pod okapem (navrh-podkrovi-detaily 3, akceptační list 5): vodorovný podhled okapu končí na vnějším líci
// stěny i s izolací. Referenční čára střechy leží na líci nosné vrstvy, izolace je před ní – podhled by jinak
// zajížděl až ke zdivu.
import type { Id } from '../ids/index.ts';
import { readValue } from '../memo/read-value.ts';
import type { Model } from '../model/types.ts';
import { roofGeometry } from '../roof/planes.ts';
import type { Roof } from '../roof/types.ts';
import { allWalls } from '../wall/queries.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { wallFootprint } from '../wall-roof/footprint.ts';
import { edgeFaces } from './walls.ts';

const cache = new WeakMap<Model, Map<Id, readonly (readonly [number, number])[]>>();

/** Sahá stěna výškou k okapu? Stěna připojená ke střeše ano; ostatní podle vršku a spodku. */
function reaches(m: Model, w: Parameters<typeof wallHeight>[1], roofId: Id, eaveZ: number): boolean {
  if (w.roofAttach) return w.roofAttach.roofId === roofId;
  const h = wallHeight(m, w);
  return h.top > eaveZ - 20 && h.top - h.height < eaveZ;
}

function compute(m: Model, roof: Roof): [number, number][] {
  const g = roofGeometry(m, roof);
  const out = new Map<number, number>();
  const eaves = g.planes.filter((p) => !g.edges[p.edge]?.gable);
  for (const w of allWalls(m)) {
    if (w.variant.kind !== 'main' && JSON.stringify(w.variant) !== JSON.stringify(roof.variant)) continue;
    // Bouraná stěna podhled nové střechy nezkrátí.
    if (w.status === 'demolished' && roof.status !== 'demolished') continue;
    let pts: ReturnType<typeof wallFootprint> | null = null;
    for (const p of eaves) {
      const e = g.edges[p.edge];
      if (!e || !reaches(m, w, roof.id, p.eaveZ)) continue;
      const f = edgeFaces(e, w, (pts ??= wallFootprint(m, w)));
      if (f) out.set(p.edge, Math.min(-f.outer, out.get(p.edge) ?? Infinity));
    }
  }
  return [...out];
}

/** Hrana okapu → jak daleko před referenční čárou je vnější líc stěny pod ní (mm, + ven). Bez stěny hrana chybí. */
export function wallFacesAtEaves(model: Model, roof: Roof): ReadonlyMap<number, number> {
  const list = readValue(model, `wallFacesAtEaves/${roof.id}`, (m) => {
    const own = m.elements[roof.id] === roof;
    let by = cache.get(m);
    if (!by) cache.set(m, (by = new Map()));
    const hit = own ? by.get(roof.id) : undefined;
    const v = hit ?? compute(m, roof);
    if (own && !hit) by.set(roof.id, v);
    return v;
  });
  return new Map(list);
}

/** Kde končí vodorovný podhled okapu u hrany (mm před referenční čárou): hranice přesahu, nebo líc fasády před ní. */
export const soffitEnd = (faces: ReadonlyMap<number, number>, edge: number, offset: number): number =>
  Math.max(offset, faces.get(edge) ?? offset);
