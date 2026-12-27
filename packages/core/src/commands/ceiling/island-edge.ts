// Ostrůvek s LED zůstane ostrůvkem: krček a pásek jdou dokola i podél souseda, ke kterému se úroveň teprve přisunula,
// a ostrůvek se nezaloží tam, kde by ho uřízla šikmina nebo otvor ve stropu.
import { ceilingRuns } from '../../ceiling/edges.ts';
import { islandOf } from '../../ceiling/island.ts';
import { solvedCeiling } from '../../ceiling/solve.ts';
import { BASE_LEVEL } from '../../ceiling/types.ts';
import { polygonsArea } from '../../covering/polygon.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { fail, type CommandContext } from '../types.ts';
import { ceilingSetEdge } from './edge.ts';

/** Model po změně tvaru úrovně, ve kterém má ostrůvek svou hranu zase dokola. */
export function keptIsland(before: Model, after: Model, ceilingId: Id, a: Id, ctx: CommandContext): Model {
  if (a === BASE_LEVEL) return after;
  const [s, t] = [solvedCeiling(before, ceilingId), solvedCeiling(after, ceilingId)];
  const was = s && islandOf(before, s, a);
  if (!was || !t) return after;
  const runs = ceilingRuns(after, t).filter((r) => r.levelId === a && r.place === 'edge' && !r.wall);
  if (runs.every((r) => r.type.id === was.edge.id)) return after;
  return ceilingSetEdge.run(after, { ceilingId, a, edge: was.edge.id }, ctx).model;
}

/** Odmítne ostrůvek, ze kterého by šikmina nebo otvor ve stropu kus uřízly. */
export function checkWhole(m: Model, ceilingId: Id, levelId: Id): void {
  const s = solvedCeiling(m, ceilingId);
  const area = polygonsArea(s?.regions.find((r) => r.levelId === levelId)?.polygons ?? []);
  const whole = polygonsArea(s?.levels.find((l) => l.id === levelId)?.plan ?? []);
  if (area < whole - 1000 || !whole)
    fail('invalid', 'Sem se ostrůvek nevejde, zasahuje do šikminy nebo do otvoru ve stropu.');
}
