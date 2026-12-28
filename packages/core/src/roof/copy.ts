// Kopie střechy (nález 19-2): kopie střechy vikýře je samostatná střecha – generátoru nepatří, vikýř ji dál
// nepřepočítává. Napojení na hlavní střechu přejde na její kopii (kopírují-li se zároveň), nebo zůstane, leží-li
// kopie nad toutéž rovinou; jinak se zruší. Zrcadlená kopie má hrany obrysu v opačném pořadí.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { insidePoly } from '../roof-frame/spec.ts';
import { roofGeometry } from './planes.ts';
import { findRoof } from './queries.ts';
import { mirroredEdge as flipped, movedSurfaces } from './rehost.ts';
import type { Roof, RoofJoin } from './types.ts';

function copiedJoin(m: Model, r: Roof, j: RoofJoin, map: ReadonlyMap<Id, Id>, mirrored: boolean) {
  const target = findRoof(m, j.roofId);
  if (!target) return null;
  const n = target.outline.length;
  const own = mirrored ? flipped(j.edge, r.outline.length) : j.edge;
  const to = map.get(j.roofId);
  if (to) {
    const at = (e: number) => (mirrored ? flipped(e, n) : e);
    const under = j.under === undefined ? {} : { under: at(j.under) };
    return { ...j, roofId: to, edge: own, plane: at(j.plane), ...under };
  }
  const k = r.outline.length || 1;
  const c = {
    x: r.outline.reduce((s, p) => s + p.x, 0) / k,
    y: r.outline.reduce((s, p) => s + p.y, 0) / k,
  };
  const plane = roofGeometry(m, target).planes.find((p) => p.edge === (j.under ?? j.plane));
  return plane && insidePoly(c, plane.polygon) ? { ...j, edge: own } : null;
}

/** Kopie střechy `r` (už na novém místě, s novým id); `map` = původní → kopie prvků téže operace. */
export function copiedRoof(m: Model, r: Roof, map: ReadonlyMap<Id, Id>, mirrored = false): Roof {
  const n = r.outline.length;
  const own = mirrored ? movedSurfaces(r, (e) => [flipped(e, n)]) : r;
  const { generator: _g, joinRoof, ...rest } = own;
  const join = joinRoof && copiedJoin(m, r, joinRoof, map, mirrored);
  return join ? { ...rest, joinRoof: join } : rest;
}
