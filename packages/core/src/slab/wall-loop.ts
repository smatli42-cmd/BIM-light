// Uzavřený obvod stěn kolem prostoru (návrh deska-sleduje-stěny 3.3 bod 2, Archicad kouzelná hůlka): ze stěny
// se najde prostor, který ohraničuje, a jeho obrys po vnitřních lících. Stěna mezi dvěma prostory: rozhodne
// bod (bližší strana), bez bodu menší prostor. Hranice prostoru je stejná jako u místnosti (room/).
import { nearestOnPath, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { loopRuns } from '../covering/faces.ts';
import type { Model, Status, VariantRef } from '../model/types.ts';
import { freeSpaceLoops } from '../room/arrangement.ts';
import { boundingShapes, boundingWalls } from '../room/bounding.ts';
import { signedArea } from './geometry.ts';

export interface WallLoop {
  /** Obrys prostoru po vnitřních lících stěn (proti směru hodin). */
  readonly outline: readonly Vec2[];
  /** Stěny, které prostor ohraničují. */
  readonly wallIds: readonly Id[];
}

const distToLoop = (p: Vec2, loop: readonly Vec2[]) =>
  Math.min(
    ...loop.map((a, i) => {
      const end = loop[(i + 1) % loop.length] as Vec2;
      return nearestOnPath({ kind: 'line', start: a, end }, p).distance;
    }),
  );

/** Obvod prostoru u stěny `wallId` (u bodu `point`), nebo null, když stěny prostor neuzavírají. */
export function wallLoop(
  model: Model,
  storeyId: Id,
  status: Status,
  variant: VariantRef,
  wallId: Id,
  point?: Vec2,
): WallLoop | null {
  const walls = boundingWalls(model, storeyId, status, variant);
  const shapes = boundingShapes(model, walls);
  const found = freeSpaceLoops(shapes.solids)
    .filter((loop) => signedArea(loop) > 0)
    .flatMap((outline) => {
      const ids = [...new Set(loopRuns(model, walls, outline).map((r) => r.wallId))];
      return ids.includes(wallId) ? [{ outline, wallIds: ids }] : [];
    });
  const near = (l: WallLoop) => (point ? distToLoop(point, l.outline) : signedArea(l.outline));
  return found.sort((a, b) => near(a) - near(b))[0] ?? null;
}
