// Rozměry úseků líce pro dělení ploch: délka po líci, spodek a vršek nad čistou podlahou, výškové pásy zón
// – stejně jako plochy povrchů (`covering/wall-surfaces.ts`), aby příkazy a kresba viděly tytéž buňky.
import { loopRuns } from '../covering/faces.ts';
import type { FaceSide } from '../covering/types.ts';
import { faceHeights } from '../covering/wall-surfaces.ts';
import { zoneBands, zonesFor } from '../covering/zones.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { boundingWalls } from '../room/bounding.ts';
import { roomInfo } from '../room/queries.ts';
import type { Room } from '../room/types.ts';
import type { RunExtent } from './segments.ts';

/** Rozměry úseku z délky a výšek (pásy zón líce do vršku). */
export function runExtent(
  room: Room,
  wallId: Id,
  side: FaceSide,
  length: number,
  vb: number,
  vt: number,
): RunExtent {
  const bands = zoneBands(zonesFor(room, wallId, side), vt).filter((b) => b.v1 > vb);
  return { length, vb, vt, bands };
}

/** Úseky líce `wallId:strana` v místnosti (v pořadí úseků); prázdné = stěna místnost neohraničuje. */
export function faceExtents(model: Model, room: Room, wallId: Id, side: FaceSide): RunExtent[] {
  const g = roomInfo(model, room);
  if (g.state !== 'ok' || !g.outline.length) return [];
  const walls = boundingWalls(model, room.storeyId, room.status, room.variant);
  const wall = walls.find((w) => w.id === wallId);
  if (!wall) return [];
  const floorZ = (model.storeys[room.storeyId]?.elevation ?? 0) + (room.floorOffset ?? 0);
  return [g.outline, ...g.holes]
    .flatMap((loop) => loopRuns(model, walls, loop))
    .filter((r) => r.wallId === wallId && r.side === side)
    .map((r) => {
      const { vb, vt } = faceHeights(model, wall, floorZ, g.height);
      return runExtent(room, wallId, side, r.length, vb, vt);
    });
}
