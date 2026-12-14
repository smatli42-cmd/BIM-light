// Tvar podlahy a stropu v rovině plochy (prvky stavby 9, dělení ploch D3): podlaha = obrys místnosti
// s proužky v otvorech dveří, strop = obrys místnosti; strop se kreslí zespodu (v = −y, `horizontalPlane`).
// Jeden zdroj pro plochy povrchů (`surfaces.ts`) i pro rozměry dělení podlahy a stropu (`division/flat.ts`).
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { roomFloorShape } from '../room/floor.ts';
import { roomInfo } from '../room/queries.ts';
import type { Room } from '../room/types.ts';
import type { PlanePolygon } from './polygon.ts';

export type FlatPlace = 'floor' | 'ceiling';

export interface FlatShape {
  /** Obrys v rovině plochy (u = x, v = y u podlahy, v = −y u stropu). */
  readonly poly: PlanePolygon;
  readonly area: number;
  /** Obvod (sokl) – jen podlaha, strop 0. */
  readonly perimeter: number;
  /** Výška roviny (čistá podlaha, nebo podhled). */
  readonly z: number;
}

const flipY = (pts: readonly Vec2[]) => pts.map((p) => ({ x: p.x, y: -p.y })).reverse();

/** Tvar podlahy / stropu místnosti; null u neuzavřené místnosti. */
export function flatShape(model: Model, room: Room, place: FlatPlace): FlatShape | null {
  const g = roomInfo(model, room);
  if (g.state !== 'ok' || !g.outline.length) return null;
  const floorZ = (model.storeys[room.storeyId]?.elevation ?? 0) + (room.floorOffset ?? 0);
  if (place === 'floor') {
    const s = roomFloorShape(model, room, g);
    return { poly: { outer: s.outline, holes: s.holes }, area: s.area, perimeter: g.perimeter, z: floorZ };
  }
  const poly = { outer: flipY(g.outline), holes: g.holes.map(flipY) };
  return { poly, area: g.area, perimeter: 0, z: floorZ + g.height };
}
