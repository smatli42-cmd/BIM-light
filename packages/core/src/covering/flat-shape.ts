// Tvar podlahy a stropu v rovině plochy (prvky stavby 9, dělení ploch D3): podlaha = obrys místnosti
// s proužky v otvorech dveří, strop = obrys místnosti; strop se kreslí zespodu (v = −y, `horizontalPlane`).
// Jeden zdroj pro plochy povrchů (`surfaces.ts`) i pro rozměry dělení podlahy a stropu (`division/flat.ts`).
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { roomFloorShape } from '../room/floor.ts';
import { roomInfo } from '../room/queries.ts';
import type { Room } from '../room/types.ts';
import { signedArea } from '../slab/geometry.ts';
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
  const z = floorZ + g.height;
  const poly = { outer: flipY(g.outline), holes: g.holes.map(flipY) };
  const holes = [
    ...ceilingHoles(model, room, floorZ, z),
    ...slopedParts(model, room, g, floorZ).map((s) => s.ring),
  ];
  const area = signedArea(g.outline) + g.holes.reduce((a, h) => a + signedArea(h), 0);
  return { poly, ...netShape([poly], holes.map(flipY), area), perimeter: 0, z };
}
