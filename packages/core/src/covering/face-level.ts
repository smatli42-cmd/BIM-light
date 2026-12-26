// Výšky líců stěn v místnosti (návrh podhledů P2): malba a obklad končí u podhledu, který k líci přiléhá. U podhledu
// jen v části místnosti sahá líc k nejvyšší světlé výšce a nižší části se z něj odeberou.
import { roomHeights, type RoomZone } from '../ceiling/zones.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { Room } from '../room/types.ts';
import { lineIntervals, type SectionFrame } from '../section/frame.ts';
import { rect } from './polygon.ts';

export interface FaceLevel {
  readonly floorZ: number;
  /** Nejvyšší světlá výška místnosti (mm). */
  readonly roomH: number;
  /** Části místnosti s nižším podhledem; chybí = jedna výška. */
  readonly low?: readonly RoomZone[];
}

export function faceLevel(m: Model, room: Room, floorZ: number): FaceLevel {
  const { highest, zones } = roomHeights(m, room);
  const low = zones.filter((z) => z.height < highest - 0.5);
  return { floorZ, roomH: highest, ...(low.length && { low }) };
}

/** Část líce nad nižším podhledem (u po líci, v nad podlahou); `frame` = přímka těsně před lícem v místnosti. */
export const aboveCeilings = (
  low: readonly RoomZone[],
  frame: SectionFrame,
  u0: number,
  vt: number,
): Vec2[][] =>
  low.flatMap((z) =>
    z.height >= vt
      ? []
      : lineIntervals(
          frame,
          z.polygons.flatMap((p) => [p.outer, ...p.holes]),
        ).map(([a, b]) => rect(a + u0, z.height, b + u0, vt + 1)),
  );
