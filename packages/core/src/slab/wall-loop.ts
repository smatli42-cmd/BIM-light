// Uzavřený obvod stěn kolem prostoru (návrh deska-sleduje-stěny 3.3 bod 2, Archicad kouzelná hůlka): ze stěny
// se najde prostor, který ohraničuje, a jeho obrys po vnitřních lících. Stěna mezi dvěma prostory: rozhodne
// bod (bližší strana), bez bodu menší prostor. Hranice prostoru je stejná jako u místnosti (room/).
import { nearestOnPath, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { loopRuns } from '../covering/faces.ts';
import type { Model, Status, VariantRef } from '../model/types.ts';
import type { Wall } from '../wall/types.ts';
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

/** Všechny prostory, které stěny `walls` uzavírají. */
function loopsOf(model: Model, walls: readonly Wall[]): WallLoop[] {
  const shapes = boundingShapes(model, walls);
  return freeSpaceLoops(shapes.solids)
    .filter((loop) => signedArea(loop) > 0)
    .map((outline) => ({
      outline,
      wallIds: [...new Set(loopRuns(model, walls, outline).map((r) => r.wallId))],
    }));
}

/**
 * Obvod bez výběžků (konec příčky, pilíř u stěny): stěna je navíc, když prostor bez ní zůstane uzavřený jen
 * zbylými stěnami obvodu a nezmenší se. `keep` = stěna, na kterou uživatel klikl.
 */
function withoutSpurs(model: Model, walls: readonly Wall[], loop: WallLoop, keep: Id): WallLoop {
  let rest = walls;
  let best = loop;
  for (const id of loop.wallIds) {
    if (id === keep) continue;
    const without = rest.filter((w) => w.id !== id);
    const smaller = loopsOf(model, without).find(
      (l) =>
        signedArea(l.outline) >= signedArea(best.outline) - 1 &&
        l.wallIds.every((w) => best.wallIds.includes(w)),
    );
    if (smaller) [rest, best] = [without, smaller];
  }
  return best;
}

/**
 * Obvod prostoru u stěny `wallId` (u bodu `point`), nebo null, když stěny prostor neuzavírají.
 * `spurs: false` = bez výběžků do prostoru.
 */
export function wallLoop(
  model: Model,
  storeyId: Id,
  status: Status,
  variant: VariantRef,
  wallId: Id,
  point?: Vec2,
  spurs = true,
): WallLoop | null {
  const walls = boundingWalls(model, storeyId, status, variant);
  const found = loopsOf(model, walls).filter((l) => l.wallIds.includes(wallId));
  const near = (l: WallLoop) => (point ? distToLoop(point, l.outline) : signedArea(l.outline));
  const loop = found.sort((a, b) => near(a) - near(b))[0];
  if (!loop) return null;
  return spurs ? loop : withoutSpurs(model, walls, loop, wallId);
}
