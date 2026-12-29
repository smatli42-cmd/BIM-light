// Plochy povrchů místnosti (prvky stavby 9, základ 14) – jeden zdroj pro 3D, rozvinutý pohled i výkaz:
// líce stěn po obvodu i kolem ostrovů (minus otvory, po zónách), ostění, podlaha a strop z obrysu.
// Vždy se počítá z modelu; výsledek se pamatuje, dokud se nezmění stavba nebo povrchy (finish-model.ts).
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { recentModels } from '../memo/model-memo.ts';
import type { Model } from '../model/types.ts';
import { boundingWalls } from '../room/bounding.ts';
import { roomInfo } from '../room/queries.ts';
import type { Room } from '../room/types.ts';
import type { Wall } from '../wall/types.ts';
import { finishModel } from './finish-model.ts';
import { faceLevel } from './face-level.ts';
import {
  behindFronts,
  frontRings,
  frontsBefore,
  frontShelf,
  seenOpenings,
  seenShape,
} from './front-faces.ts';
import { wallFaceRuns } from './room-runs.ts';
import { horizontalPlane } from './frame.ts';
import { jambSurfaces } from './jambs.ts';
import { tileRing, type CellRect } from '../division/cells.ts';
import { divisionAt } from '../division/data.ts';
import { flatExtent } from '../division/flat.ts';
import { ownedRects, partRects, partsOn, runLayout } from '../division/layout.ts';
import { flatShape, loweredShapes, type FlatPlace, type FlatShape } from './flat-shape.ts';
import { slopeSurfaces } from './slope-surfaces.ts';
import { difference, intersectPolys, polygonsArea, unionRings, type PlanePolygon } from './polygon.ts';
import type { CoveringSurface } from './surface-types.ts';
import { faceOpenings, wallFaceSurfaces } from './wall-surfaces.ts';
import { floorHoles } from '../room/floor-openings.ts';
import { noFloorSpans } from './no-floor.ts';

const surfaces = recentModels<CoveringSurface[]>();

/** Plocha podlahy / stropu `shape` (bez dílu = zbytek po dílech, s dílem = díl ořízlý obrysem). */
function flatSurface(
  room: Room,
  place: FlatPlace,
  shape: FlatShape,
  polygons: readonly PlanePolygon[],
  part?: { id: string; typeId: Id | null },
): CoveringSurface {
  const up = place === 'floor';
  const whole = (up ? room.coverings?.floor : room.coverings?.ceiling) ?? null;
  const area = polygons === shape.polys ? shape.area : polygonsArea(polygons);
  return {
    id: part ? `${room.id}/${place}#${part.id}` : `${room.id}/${place}`,
    roomId: room.id,
    storeyId: room.storeyId,
    place,
    ...(part && { region: part.id }),
    typeId: part ? part.typeId : whole,
    polygons,
    frame: horizontalPlane(shape.z, up),
    area,
    // Sokl po obvodu nese plocha bez dílu (díly sokl nedělí – zůstává podle místnosti).
    length: up && !part ? shape.perimeter : 0,
    openings: [],
  };
}

/** Podlaha nebo strop: díly dělení (D3) jsou samostatné plochy s vlastním typem a spárořezem. */
function flatSurfaces(
  model: Model,
  room: Room,
  place: FlatPlace,
  shape: FlatShape | null,
): CoveringSurface[] {
  if (!shape) return [];
  const whole = shape.polys;
  if (!whole.length) return [];
  const div = divisionAt(room, place);
  const ext = div.parts.length ? flatExtent(model, room, place) : null;
  if (!ext) return [flatSurface(room, place, shape, whole)];
  const l = runLayout(div, 0, ext);
  const ring = (r: CellRect): Vec2[] => [...tileRing(r)];
  const parts = partsOn(div, l).flatMap((p) => {
    const polygons = intersectPolys(whole, unionRings(partRects(l, p.id).map(ring)));
    return polygons.length ? [flatSurface(room, place, shape, polygons, p)] : [];
  });
  const rest = difference(whole, ownedRects(l).map(ring));
  if (rest.length) return [flatSurface(room, place, shape, rest), ...parts];
  // Díly pokryjí celou plochu: zbytek se nevytváří (výkaz bez řádku 0 m²), obvod (sokl) nese první díl.
  const [first, ...others] = parts;
  return first ? [{ ...first, length: place === 'floor' ? shape.perimeter : 0 }, ...others] : [];
}

function compute(model: Model, room: Room): CoveringSurface[] {
  const g = roomInfo(model, room);
  if (g.state !== 'ok' || !g.outline.length) return [];
  const floorZ = (model.storeys[room.storeyId]?.elevation ?? 0) + (room.floorOffset ?? 0);
  const walls = boundingWalls(model, room.storeyId, room.status, room.variant);
  const byId = new Map(walls.map((w) => [w.id, w]));
  const count = new Map<string, number>();
  const level = faceLevel(model, room, floorZ);
  const holes = floorHoles(model, room, floorZ);
  const skirting = (id: Id | null) => !!id && model.coveringTypes[id]?.kind === 'skirting';
  const sides = wallFaceRuns(model, room, g, walls);
  const wallSurfaces = sides.flatMap((run) => {
    const wall = byId.get(run.wallId) as Wall;
    const key = `${run.wallId}:${run.side}`;
    const index = count.get(key) ?? 0;
    count.set(key, index + 1);
    const fos = faceOpenings(model, room, wall, run, floorZ);
    const fronts = frontsBefore(model, run, walls);
    const seen = fronts.length ? seenOpenings(fos, behindFronts(model, run, fronts, floorZ)) : fos;
    const shape = seenShape(model, room, wall, run, level, walls);
    const gone = fronts.length ? [...holes, ...fronts.flatMap((w) => frontRings(model, w))] : holes;
    const { vb, vt } = shape;
    return [
      ...wallFaceSurfaces(room, wall, run, index, floorZ, shape, fos, {
        spans: noFloorSpans(run, gone),
        skirting,
      }),
      ...jambSurfaces(model, room, wall, run, { floorZ, vb, vt, runIndex: index }, seen),
      ...frontShelf(model, room, wall, run, { floorZ, roomH: level.roomH, runIndex: index }, shape),
    ];
  });
  return [
    // Podlaha i pod otvory dveří (proužky v otvorech); obvod (sokl) zůstává podle místnosti.
    ...flatSurfaces(model, room, 'floor', flatShape(model, room, 'floor')),
    ...wallSurfaces,
    ...flatSurfaces(model, room, 'ceiling', flatShape(model, room, 'ceiling')),
    // Podhled jen v části místnosti: jeho plocha zvlášť ve své výšce, úprava stropu i jeho díly jsou společné.
    ...loweredShapes(model, room).flatMap(({ key, shape }) =>
      flatSurfaces(model, room, 'ceiling', shape).map((x) => ({ ...x, id: `${x.id}@${key}` })),
    ),
    ...slopeSurfaces(model, room, g, floorZ),
  ];
}

/** Plochy povrchů jedné místnosti (prázdné u neuzavřené / nadbytečné místnosti). */
export function roomSurfaces(given: Model, room: Room): CoveringSurface[] {
  const model = finishModel(given);
  const m = surfaces(model);
  const hit = m.get(room.id);
  if (hit) return hit;
  const s = compute(model, room);
  m.set(room.id, s);
  return s;
}

/** Plochy všech místností modelu nebo podlaží. */
export const allSurfaces = (model: Model, storeyId?: Id): CoveringSurface[] =>
  Object.values(model.rooms)
    .filter((r) => storeyId === undefined || r.storeyId === storeyId)
    .flatMap((r) => roomSurfaces(model, r));
