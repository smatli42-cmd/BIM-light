// Tvar podlahy a stropu v rovině plochy (prvky stavby 9, dělení ploch D3): podlaha = obrys místnosti
// s proužky v otvorech dveří, strop = obrys místnosti; strop se kreslí zespodu (v = −y, `horizontalPlane`).
// Jeden zdroj pro plochy povrchů (`surfaces.ts`) i pro rozměry dělení podlahy a stropu (`division/flat.ts`).
import { roomPolys } from '../ceiling/solve.ts';
import { BASE_LEVEL } from '../ceiling/types.ts';
import { roomHeights, type RoomZone } from '../ceiling/zones.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { roomFloorShape } from '../room/floor.ts';
import type { RoomGeometry } from '../room/geometry.ts';
import { hangingAt } from '../room/hanging.ts';
import { roomInfo } from '../room/queries.ts';
import type { Room } from '../room/types.ts';
import { ceilingHoles, floorHoles } from '../room/floor-openings.ts';
import { slopedParts } from './slope-surfaces.ts';
import { difference, polygonsArea, type PlanePolygon } from './polygon.ts';

export type FlatPlace = 'floor' | 'ceiling';

export interface FlatShape {
  /** Obrys v rovině plochy (u = x, v = y u podlahy, v = −y u stropu). */
  readonly poly: PlanePolygon;
  /**
   * Skutečná plocha: obrys bez otvorů v desce (schodiště, šachta), u stropu bez šikmin – ty jsou samostatné
   * plochy (slope-surfaces.ts). Dělení plochy se dál měří od obrysu místnosti (`poly`).
   */
  readonly polys: readonly PlanePolygon[];
  readonly area: number;
  /** Obvod (sokl) – jen podlaha, strop 0. */
  readonly perimeter: number;
  /** Výška roviny (čistá podlaha, nebo podhled). */
  readonly z: number;
}

const flipY = (pts: readonly Vec2[]) => pts.map((p) => ({ x: p.x, y: -p.y })).reverse();

/** Plocha bez otvorů; bez otvorů beze změny. */
function netShape(polys: readonly PlanePolygon[], holes: readonly (readonly Vec2[])[], area: number) {
  const net = difference(polys, holes);
  return holes.length ? { polys: net, area: polygonsArea(net) } : { polys, area };
}

/** Tvar podlahy / stropu místnosti; null u neuzavřené místnosti. */
export function flatShape(model: Model, room: Room, place: FlatPlace): FlatShape | null {
  const g = roomInfo(model, room);
  if (g.state !== 'ok' || !g.outline.length) return null;
  const floorZ = (model.storeys[room.storeyId]?.elevation ?? 0) + (room.floorOffset ?? 0);
  if (place === 'floor') {
    const s = roomFloorShape(model, room, g);
    const poly = { outer: s.outline, holes: s.holes };
    const net = netShape([poly], floorHoles(model, room, floorZ), s.area);
    return { poly, ...net, perimeter: g.perimeter, z: floorZ };
  }
  const { main } = ceilingParts(model, room);
  if (!main) return null;
  // Nad nízkou předstěnou strop pokračuje.
  const [whole] = roomPolys(model, room);
  const poly = { outer: flipY(whole?.outer ?? g.outline), holes: (whole?.holes ?? g.holes).map(flipY) };
  return { ...partShape(model, room, g, floorZ, main), poly };
}

/** Strop místnosti po podhledech: hlavní část (holý strop, jinak největší podhled) a snížené části zvlášť. */
function ceilingParts(model: Model, room: Room): { main: RoomZone | undefined; lowered: RoomZone[] } {
  const { zones } = roomHeights(model, room);
  const size = (z: RoomZone) => polygonsArea(z.polygons);
  const main =
    zones.find((z) => !z.ceilingId && !z.slabId && !z.boxId && !z.open) ??
    zones.find((z) => z.open) ??
    zones.reduce<RoomZone | undefined>((a, z) => (a && size(a) >= size(z) ? a : z), undefined);
  return { main, lowered: zones.filter((z) => z !== main) };
}

/** Strop části místnosti bez otvorů a šikmin (ty jsou samostatné plochy). */
function partShape(model: Model, room: Room, g: RoomGeometry, floorZ: number, part: RoomZone): FlatShape {
  const z = floorZ + part.height;
  const polys = part.polygons.map((p) => ({ outer: flipY(p.outer), holes: p.holes.map(flipY) }));
  const holes = [
    ...ceilingHoles(model, room, floorZ, z),
    ...slopedParts(model, room, g, floorZ).map((s) => s.ring),
    ...hangingAt(model, room, g, z),
  ];
  const poly = polys[0] ?? { outer: [], holes: [] };
  return { poly, ...netShape(polys, holes.map(flipY), polygonsArea(polys)), perimeter: 0, z };
}

/** Podhledy v části místnosti a jejich úrovně jako samostatné plochy stropu (hlavní část dává `flatShape`). */
export function loweredShapes(model: Model, room: Room): { key: string; shape: FlatShape }[] {
  const g = roomInfo(model, room);
  const { lowered } = ceilingParts(model, room);
  if (g.state !== 'ok' || !lowered.length) return [];
  const floorZ = (model.storeys[room.storeyId]?.elevation ?? 0) + (room.floorOffset ?? 0);
  const key = (z: RoomZone) =>
    [z.ceilingId, ...(z.levelId && z.levelId !== BASE_LEVEL ? [z.levelId] : [])].join('/');
  return lowered.map((z) => ({
    key: z.ceilingId ? key(z) : z.boxId ? `kaslik/${z.boxId}` : z.open ? 'bez-desky' : `deska/${z.slabId}`,
    shape: partShape(model, room, g, floorZ, z),
  }));
}
