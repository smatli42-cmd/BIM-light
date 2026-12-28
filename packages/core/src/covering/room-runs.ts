// Úseky líců stěn místnosti v pořadí pro povrchy, pohledy a dělení: obrys, ostrovy a nakonec stěny nad
// podlahou (room/hanging.ts – bok vikýře místnost nezmenší, jeho líce se ale natírají).
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { hangingLoops } from '../room/hanging.ts';
import type { RoomShape } from '../room/shape.ts';
import type { Room } from '../room/types.ts';
import { pointInPolygon } from '../selection/pick.ts';
import type { Wall } from '../wall/types.ts';
import { loopRuns, type FaceRun } from './faces.ts';
import { outlineRuns } from './front-faces.ts';

/** Bod před lícem (mm): čelo stěny nad podlahou opřené o stěnu místnosti volné není. */
const BEFORE = 2;

export function wallFaceRuns(
  model: Model,
  room: Room,
  g: Pick<RoomShape, 'outline' | 'holes'>,
  walls: readonly Wall[],
): FaceRun[] {
  const open = (r: FaceRun) => {
    // Zadní konec boku vikýře sedí ve skladbě střechy, natírá se jen líc.
    if ((r.side === 'start' || r.side === 'end') && walls.find((w) => w.id === r.wallId)?.roofBase)
      return false;
    const { point, dir } = r.at(r.length / 2);
    const front: Vec2 = { x: point.x + dir.y * BEFORE, y: point.y - dir.x * BEFORE };
    return pointInPolygon(front, g.outline);
  };
  return [
    ...outlineRuns(model, room, g, walls),
    ...hangingLoops(model, room, g, walls)
      .flatMap((loop) => loopRuns(model, walls, loop))
      .filter(open)
      .map((r): FaceRun => ({ ...r, hanging: true })),
  ];
}
