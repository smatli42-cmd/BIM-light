// Rozměry úseků líce pro dělení ploch: délka po líci, spodek a vršek nad čistou podlahou, výškové pásy zón
// – stejně jako plochy povrchů (`covering/wall-surfaces.ts`), aby příkazy a kresba viděly tytéž buňky.
import { faceLevel } from '../covering/face-level.ts';
import { faceShape } from '../covering/face-shape.ts';
import { loopRuns } from '../covering/faces.ts';
import type { FaceSide } from '../covering/types.ts';
import { faceOpenings } from '../covering/wall-surfaces.ts';
import { zoneBands, zonesFor } from '../covering/zones.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { boundingWalls } from '../room/bounding.ts';
import { roomInfo } from '../room/queries.ts';
import type { Room } from '../room/types.ts';
import { openingRefs, type RefOpening } from './refs.ts';
import type { RunExtent } from './segments.ts';

/** Rozměry úseku z délky a výšek (pásy zón líce do vršku) a otvorů (vazby čar). */
export function runExtent(
  room: Room,
  wallId: Id,
  side: FaceSide,
  length: number,
  vb: number,
  vt: number,
  openings: readonly RefOpening[] = [],
): RunExtent {
  const bands = zoneBands(zonesFor(room, wallId, side), vt).filter((b) => b.v1 > vb);
  return { length, vb, vt, bands, ...(openings.length && { refs: openingRefs(openings) }) };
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
      const { vb, vt } = faceShape(model, room, wall, r, faceLevel(model, room, floorZ));
      return runExtent(room, wallId, side, r.length, vb, vt, faceOpenings(model, room, wall, r, floorZ));
    });
}

/** Otvory úseku líce pro vazbu dělicí čáry (panel výběru): id a rozsah, zleva doprava. */
export function faceRefOpenings(
  model: Model,
  room: Room,
  wallId: Id,
  side: FaceSide,
  run = 0,
): { id: Id; u0: number; u1: number; v0: number; v1: number }[] {
  const refs = faceExtents(model, room, wallId, side)[run]?.refs ?? {};
  return Object.keys(refs)
    .filter((k) => k.startsWith('opening:') && k.endsWith(':left'))
    .map((k) => {
      const id = k.slice(8, -5);
      return {
        id,
        u0: refs[k] as number,
        u1: refs[`opening:${id}:right`] as number,
        v0: refs[`sill:${id}`] as number,
        v1: refs[`head:${id}`] as number,
      };
    })
    .sort((a, b) => a.u0 - b.u0);
}
