// Místnosti v kresbě pohledu: podlaží pohledu, hlavní model, viditelná vrstva „Místnosti“, filtr
// rekonstrukce a pravidla přes funkci grafiky; razítko podle položky `room.stamp`.
import type { Primitive } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { signedArea } from '../slab/geometry.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { categoryState } from '../view/effective.ts';
import type { View } from '../view/types.ts';
import { drawRoom, roomFacts } from './draw.ts';
import { roomGeometry, type RoomGeometry } from './geometry.ts';
import { allRoomGeometry } from './queries.ts';
import type { Room } from './types.ts';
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
  const geo = allRoomGeometry(model, view.storeyId);
  const rooms = Object.values(model.rooms).filter(
    (r) => r.storeyId === view.storeyId && r.variant.kind === 'main',
  );
  return rooms.flatMap(
    each(log, 'room', (r) => {
      const known = geo.get(r.id);
      // Vadná místnost: výpočet zopakuje chybu, ať je v nevykreslených s id a důvodem (K6-3).
      const g = !known || known.state === 'invalid' ? roomGeometry(model, r) : known;
      const gx = resolveGraphics(model.display, view, roomFacts(model, r));
      return drawRoom(model, r, g, view.scale, gx, roomsInside(r, g, rooms, geo));
    }),
  );
}
