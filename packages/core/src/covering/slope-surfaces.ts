// Podhled na šikmině (fronta-nalezu-2 DP-2): pod střechou, která je níž než podhled místnosti, jde úprava stropu
// po spodním líci střechy. Každá rovina střechy = samostatná plocha ve své rovině (skutečná plocha šikminy, jak
// se maluje), bez střešních oken, vikýřů a prostupů; rovný strop (flat-shape.ts) tyto části vynechá.
import { linedRoofFaces } from '../ceiling/lining.ts';
import { roomHeights } from '../ceiling/zones.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { RoomGeometry } from '../room/geometry.ts';
import type { Room } from '../room/types.ts';
import { signedArea } from '../slab/geometry.ts';
import { lowestPart } from '../wall-roof/lowest.ts';
import { aboveLevel } from '../wall-roof/prisms.ts';
import type { RoomFace } from '../wall-roof/room-faces.ts';
import type { ZPlane } from '../wall-roof/underside.ts';
import type { PlaneFrame } from './frame.ts';
import { difference, intersectPolys, polygonsArea, type PlanePolygon } from './polygon.ts';
import type { CoveringSurface } from './surface-types.ts';

/** Nejmenší plocha šikminy (mm²); menší kousek je jen zaokrouhlení hrany. */
const MIN_AREA = 100;

export interface SlopedPart {
  readonly face: RoomFace;
  /** Část místnosti pod šikminou v půdorysu. */
  readonly region: PlanePolygon;
  readonly ring: readonly Vec2[];
}

/** Části místnosti, nad kterými je střecha níž než podhled místnosti (a výš než podlaha). */
export function slopedParts(model: Model, room: Room, g: RoomGeometry, floorZ: number): SlopedPart[] {
  if (g.state !== 'ok') return [];
  return roomHeights(model, room).zones.flatMap((z) =>
    slopedUnder(model, room, z.polygons, floorZ, floorZ + z.height),
  );
}

/** Šikminy v části místnosti s podhledem ve výšce `top`. */
function slopedUnder(
  model: Model,
  room: Room,
  base: readonly PlanePolygon[],
  floorZ: number,
  top: number,
): SlopedPart[] {
  // Střecha nižšího přístavku celá pod podlahou místnosti podhled netvoří.
  const faces = linedRoofFaces(model, room).filter(
    (f) => polygonsArea(aboveLevel(intersectPolys(base, f.region), f, floorZ)) > 1,
  );
  return faces.flatMap((face, i) => {
    if (Math.hypot(face.a, face.b) < 1e-9 && face.c >= top - 1) return [];
    const under = lowestPart(base, faces, i);
    const high = aboveLevel(under, face, top);
    const low = high.length ? difference(under, high.map((p) => p.outer)) : under; // prettier-ignore
    return aboveLevel(low, face, floorZ)
      .filter((region) => polygonsArea([region]) > MIN_AREA)
      .map((region) => ({ face, region, ring: region.outer }));
  });
}

/** Rám šikminy: u vodorovně, v po spádu nahoru, normála dolů do místnosti. */
function slopeFrame(p: ZPlane): PlaneFrame {
  const g = Math.hypot(p.a, p.b);
  const n = Math.hypot(g, 1);
  const [dx, dy] = g < 1e-9 ? [0, -1] : [p.a / g, p.b / g];
  const v = { x: dx / n, y: dy / n, z: g / n };
  const normal = { x: p.a / n, y: p.b / n, z: -1 / n };
  const u = {
    x: v.y * normal.z - v.z * normal.y,
    y: v.z * normal.x - v.x * normal.z,
    z: v.x * normal.y - v.y * normal.x,
  };
  return { kind: 'plane', origin: { x: 0, y: 0, z: p.c }, u, v, normal };
}

/** Obrys z půdorysu do roviny šikminy (proti směru hodin). */
function toPlane(f: PlaneFrame, p: ZPlane, ring: readonly Vec2[], ccw: boolean): Vec2[] {
  const out = ring.map((q) => {
    const d = { x: q.x, y: q.y, z: p.a * q.x + p.b * q.y };
    return {
      x: d.x * f.u.x + d.y * f.u.y + d.z * f.u.z,
      y: d.x * f.v.x + d.y * f.v.y + d.z * f.v.z,
    };
  });
  return signedArea(out) > 0 === ccw ? out : out.reverse();
}

/** Plochy podhledu na šikminách místnosti. */
export function slopeSurfaces(model: Model, room: Room, g: RoomGeometry, floorZ: number): CoveringSurface[] {
  const typeId = room.coverings?.ceiling ?? null;
  return slopedParts(model, room, g, floorZ).flatMap(({ face, region }, i): CoveringSurface[] => {
    const windows = Object.values(model.slabOpenings)
      .filter((o) => o.roofPlace && o.hostIds.includes(face.roofId))
      .map((o) => o.outline);
    const frame = slopeFrame(face);
    const polygons = difference([region], windows).map((p) => ({
      outer: toPlane(frame, face, p.outer, true),
      holes: p.holes.map((h) => toPlane(frame, face, h, false)),
    }));
    if (!polygons.length) return [];
    return [
      {
        ...{ id: `${room.id}/slope/${i}`, roomId: room.id, storeyId: room.storeyId, place: 'slope' },
        ...{ typeId, polygons, frame, area: polygonsArea(polygons), length: 0, openings: [] },
      },
    ];
  });
}
