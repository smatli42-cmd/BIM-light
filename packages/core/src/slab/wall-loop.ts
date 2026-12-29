// Uzavřený obvod stěn kolem prostoru (návrh deska-sleduje-stěny 3.3 bod 2, Archicad kouzelná hůlka): ze stěny
// se najde prostor, který ohraničuje, a jeho obrys po vnitřních lících. Stěna mezi dvěma prostory: rozhodne
// bod (bližší strana), bez bodu menší prostor. Hranice prostoru je stejná jako u místnosti (room/).
import { modelMemo } from '../memo/model-memo.ts';
import { nearestOnPath, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { loopRuns } from '../covering/faces.ts';
import type { Model, Status, VariantRef } from '../model/types.ts';
import { removeElements, removeRelations } from '../model/update.ts';
import { connectionsOf, sidesFor } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';
import { freeSpaceLoops } from '../room/arrangement.ts';
import { boundingWalls, wallSolids } from '../room/bounding.ts';
import { wallFeet, footLevel } from '../room/hanging.ts';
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
  return freeSpaceLoops(wallSolids(model, walls))
    .filter((loop) => signedArea(loop) > 0)
    .map((outline) => ({
      outline,
      wallIds: [...new Set(loopRuns(model, walls, outline).map((r) => r.wallId))],
    }));
}

/** Má stěna konec, na který žádná ze stěn `others` nenavazuje? */
function hasFreeEnd(model: Model, id: Id, others: readonly Wall[]): boolean {
  const near = new Set(others.map((w) => w.id));
  const taken = connectionsOf(model, id)
    .map((c) => sidesFor(c, id))
    .filter((s) => near.has(s.other.wallId))
    .map((s) => s.own.at);
  return !(['ATSTART', 'ATEND'] as const).every((at) => taken.includes(at));
}

const withoutWall = (model: Model, id: Id): Model =>
  removeRelations(
    removeElements(model, new Set([id])),
    connectionsOf(model, id).map((c) => c.id),
  );

/**
 * Obvod bez výběžků (konec příčky, pilíř u stěny): stěna je navíc, když prostor bez ní zůstane uzavřený jen
 * zbylými stěnami obvodu a nezmenší se. `keep` = stěna, na kterou uživatel klikl.
 */
function withoutSpurs(model: Model, walls: readonly Wall[], loop: WallLoop, keep: Id): WallLoop {
  let [m, rest, best] = [model, walls, loop];
  for (const id of loop.wallIds) {
    if (id === keep) continue;
    const without = rest.filter((w) => w.id !== id);
    // Zbytek zdi v nároží (zeď vybouraná za rohem): sousedé jsou k němu zkosení, bez něj by zůstal klín.
    const x = hasFreeEnd(m, id, without) ? withoutWall(m, id) : m;
    const smaller = loopsOf(x, without).find(
      (l) =>
        signedArea(l.outline) >= signedArea(best.outline) - 1 &&
        l.wallIds.every((w) => best.wallIds.includes(w)),
    );
    if (smaller) [m, rest, best] = [x, without, smaller];
  }
  return best;
}

/** Prostory podlaží – pro jeden model se počítají jednou, ne při každém pohybu myši (DS2-2). */
const storeyLoops = modelMemo(
  (storeyId: Id, status: Status, variant: VariantRef) => JSON.stringify([storeyId, status, variant]),
  (model, storeyId: Id, status: Status, variant: VariantRef) => {
    const all = boundingWalls(model, storeyId, status, variant);
    // Stěna celá nad podlahou (bok vikýře) prostor nedělí; obvod má, jen když na ni uživatel klikne.
    const level = footLevel(model, storeyId);
    const walls = all.filter((w) => wallFeet(model, w, level).floor.length > 0);
    const of = (ws: readonly Wall[]) => ({
      walls: ws,
      loops: loopsOf(model, ws),
      clean: new Map<string, WallLoop>(),
    });
    const standing = of(walls);
    return { standing, all: walls.length === all.length ? standing : of(all) };
  },
);

/**
 * Obvod prostoru u stěny `wallId` (u bodu `point`), nebo null, když stěny prostor neuzavírají.
 * `spurs: false` = bez výběžků do prostoru. Tentýž obvod téhož modelu je týž objekt.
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
  const { standing, all } = storeyLoops(model, storeyId, status, variant);
  const { walls, loops, clean } = standing.walls.some((w) => w.id === wallId) ? standing : all;
  const found = loops.filter((l) => l.wallIds.includes(wallId));
  const near = (l: WallLoop) => (point ? distToLoop(point, l.outline) : signedArea(l.outline));
  const loop = found.sort((a, b) => near(a) - near(b))[0];
  if (!loop) return null;
  if (spurs) return loop;
  const key = `${wallId}|${loops.indexOf(loop)}`;
  const done = clean.get(key) ?? withoutSpurs(model, walls, loop, wallId);
  clean.set(key, done);
  return done;
}
