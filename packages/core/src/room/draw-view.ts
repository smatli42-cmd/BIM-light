// Místnosti v kresbě pohledu: podlaží pohledu, hlavní model, viditelná vrstva „Místnosti“, filtr
// rekonstrukce a pravidla přes funkci grafiky; velikosti a volby razítka ze stylu pohledu.
import type { Primitive } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { signedArea } from '../slab/geometry.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { partVisible } from '../style/parts.ts';
import { categoryState, styleOfView } from '../view/effective.ts';
import type { View } from '../view/types.ts';
import { drawRoom, roomFacts } from './draw.ts';
import type { RoomGeometry } from './geometry.ts';
import { allRoomGeometry } from './queries.ts';
import type { Room } from './types.ts';
import { stampFields } from './stamp.ts';
import { each, type SkipLog } from '../draw-guard/skip-log.ts';

/** Obrysy menších místností, které leží uvnitř místnosti r (WC uprostřed haly) – jejich barva musí být vidět. */
function roomsInside(
  r: Room,
  g: RoomGeometry,
  rooms: readonly Room[],
  geo: ReadonlyMap<Id, RoomGeometry>,
): (readonly Vec2[])[] {
  if (!g.holes.length) return [];
  return rooms.flatMap((o) => {
    const outline = o.id === r.id ? undefined : geo.get(o.id)?.outline;
    if (!outline?.length || Math.abs(signedArea(outline)) >= Math.abs(signedArea(g.outline))) return [];
    return outline.every((p) => pointInPolygon(p, g.outline)) ? [outline] : [];
  });
}

export function drawRooms(model: Model, view: View, log?: SkipLog): Primitive[] {
  if (!categoryState(model.display, view, 'room').visible) return [];
  const fields = stampFields(styleOfView(model.display, view));
  const geo = allRoomGeometry(model, view.storeyId);
  const leader = partVisible(model.display, view, 'room.tagLeader');
  const rooms = Object.values(model.rooms).filter(
    (r) => r.storeyId === view.storeyId && r.variant.kind === 'main',
  );
  return rooms.flatMap(
    each(log, 'room', (r) => {
      const g = geo.get(r.id);
      const eff = resolveGraphics(model.display, view, roomFacts(model, r));
      return g ? drawRoom(model, r, g, view.scale, fields, eff, leader, roomsInside(r, g, rooms, geo)) : [];
    }),
  );
}
