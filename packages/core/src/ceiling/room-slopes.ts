// Šikminy nad místností pro AI (podhledy P11): kde je pod střechou nízko, aby vodorovný podhled nenavrhla přes krokve.
import type { Model } from '../model/types.ts';
import { atticPieces } from '../room/attic.ts';
import type { Room } from '../room/types.ts';
import { zAt } from '../wall-roof/underside.ts';
import { boxOf, levelBoxCenter } from './level-box.ts';
import { roomFloorLevel, roomPolys, roomStructureLevel } from './solve.ts';

const r = Math.round;

/** Část místnosti pod jednou rovinou: sklon (°, 0 = rovný strop) a výška spodního líce nad podlahou (mm). */
export interface RoomSlope {
  readonly angle: number;
  readonly low: number;
  readonly high: number;
  readonly center: { readonly x: number; readonly y: number };
  readonly width: number;
  readonly depth: number;
}

/** Části místnosti pod šikminami i pod rovným stropem; null = střecha místnost nezmenšuje. */
export function roomSlopes(m: Model, room: Room): RoomSlope[] | null {
  const floor = roomFloorLevel(m, room);
  const height = roomStructureLevel(m, room) - floor;
  const parts = roomPolys(m, room).flatMap(
    (p) => atticPieces(m, room, { outline: p.outer, holes: p.holes }, floor, height) ?? [],
  );
  const slopes = parts.flatMap(({ region, plane }) => {
    const pts = region.flatMap((q) => q.outer);
    if (!pts.length) return [];
    const levels = pts.map((q) => zAt(plane, q) - floor);
    const box = boxOf(pts);
    const c = levelBoxCenter(box);
    return [
      {
        angle: r((Math.atan(Math.hypot(plane.a, plane.b)) * 1800) / Math.PI) / 10,
        ...{ low: r(Math.min(...levels)), high: r(Math.max(...levels)) },
        center: { x: r(c.x), y: r(c.y) },
        ...{ width: r(box.x1 - box.x0), depth: r(box.y1 - box.y0) },
      },
    ];
  });
  return slopes.some((s) => s.angle > 0) ? slopes : null;
}
