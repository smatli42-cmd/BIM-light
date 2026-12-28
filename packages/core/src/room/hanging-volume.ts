// Objem stěn nad podlahou uvnitř místnosti (hanging.ts): z plochy neubírají, z objemu vzduchu ano – od svého
// spodku po vršek, nejvýš po podhled nebo šikminu nad sebou.
import type { RoomZone } from '../ceiling/zones.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { signedArea } from '../slab/geometry.ts';
import { baseAt } from '../wall-roof/prisms.ts';
import { headroomFaces } from '../wall-roof/room-faces.ts';
import { zAt } from '../wall-roof/underside.ts';
import { triangulate } from '../roof/triangulate.ts';
import { hangingPrisms } from './hanging.ts';
import type { RoomShape } from './shape.ts';
import type { Room } from './types.ts';

const within = (p: Vec2, polys: readonly { outer: readonly Vec2[]; holes: readonly (readonly Vec2[])[] }[]) =>
  polys.some((q) => pointInPolygon(p, q.outer) && !q.holes.some((h) => pointInPolygon(p, h)));

/** Objem (mm³) stěn nad podlahou pod stropem místnosti; výška se bere v těžištích trojúhelníků půdorysu. */
export function hangingVolume(
  model: Model,
  room: Room,
  shape: RoomShape,
  floor: number,
  zones: readonly RoomZone[],
): number {
  const prisms = hangingPrisms(model, room, shape);
  if (!prisms.length) return 0;
  const faces = headroomFaces(model, room.storeyId, room.status).filter((f) => f.region.length > 0);
  const ceiling = (p: Vec2) => {
    const zone = zones.find((z) => within(p, z.polygons));
    const roofs = faces.filter((f) => within(p, f.region)).map((f) => zAt(f, p));
    return zone ? Math.min(floor + zone.height, ...roofs.filter((z) => z > floor)) : -Infinity;
  };
  return prisms
    .flatMap((p) => triangulate(p.polygon).map((t) => ({ p, t: t.map((i) => p.polygon[i] as Vec2) })))
    .reduce((sum, { p, t }) => {
      const c = { x: t.reduce((s, q) => s + q.x / 3, 0), y: t.reduce((s, q) => s + q.y / 3, 0) };
      const h = Math.min(zAt(p.top, c), ceiling(c)) - baseAt(p, c);
      return sum + Math.abs(signedArea(t)) * Math.max(0, h);
    }, 0);
}
