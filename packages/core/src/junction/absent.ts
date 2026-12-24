// Napojení ve výšce, kde jedna ze stěn už není (hlášení uživatele 2026-11-29, bod C): nad korunou nižší
// stěny se uzel spočítá bez ní. Zůstane-li konec sám, jde celou tloušťkou až na vzdálený (vnější) líc
// chybějící stěny – žádná šikmá plocha pokosu ve vzduchu (Revit / Archicad: štít nad nižší okapovou zdí).
import type { PathEnd } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { bandKey } from '../wall/band-mark.ts';
import { getWall } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';
import { solveCorner } from './corner.ts';
import { cornerStyleOf } from './corner-style.ts';
import { armKey, armOf, frameNear, reachOf, type Arm, type Frame } from './frame.ts';
import { isCollinear, solveMulti, solveStraight } from './multi.ts';
import { endNode, type ArmRef } from './nodes.ts';
import { endResult } from './solve.ts';
import { crossOrder, stopAt } from './travel.ts';
import { sameCut, type NodeResult } from './types.ts';

/** Konec celou tloušťkou na vzdálený líc stěny `other`. */
function fullEnd(j: Arm, other: Frame): NodeResult {
  const cut = stopAt(j, other, crossOrder(j, other).far);
  const end = { join: 'corner' as const, layers: sameCut([cut], reachOf([j, other]), j.layers.length) };
  return { ends: new Map([[armKey(j.wall.id, j.end), end]]), gaps: new Map() };
}

function withoutAbsent(model: Model, wallId: Id, end: PathEnd, absent: ReadonlySet<Id>): NodeResult | null {
  const node = endNode(model, wallId, end);
  const arm = (r: ArmRef) => armOf(model, getWall(model, r.wallId), r.end);
  if (node.kind === 'tee') {
    if (!absent.has(node.hostId)) return null;
    const j = arm(node.arm);
    return fullEnd(j, frameNear(model, getWall(model, node.hostId), j.origin));
  }
  if (node.kind !== 'group' || !node.arms.some((a) => absent.has(a.wallId))) return null;
  const rest = node.arms.filter((a) => !absent.has(a.wallId)).map(arm);
  const [a, b] = rest;
  if (rest.length === 1 && a) {
    const gone = node.arms.find((x) => absent.has(x.wallId)) as ArmRef;
    return fullEnd(a, arm(gone));
  }
  if (rest.length > 2 || !a || !b) return solveMulti(rest);
  if (isCollinear(a, b)) return solveStraight(a, b);
  const conn = node.conns.find(
    (c) => [c.relating.wallId, c.related.wallId].sort().join() === [a.wall.id, b.wall.id].sort().join(),
  );
  return solveCorner(a, b, cornerStyleOf(conn, a, b));
}

const cache = new Map<string, { deps: readonly unknown[]; result: NodeResult | null }>();

/** Jako endResult, ale stěny `absent` v uzlu nejsou (nad jejich korunou / pod spodkem). */
export function endResultWithout(model: Model, wallId: Id, end: PathEnd, absent: ReadonlySet<Id>) {
  const base = endResult(model, wallId, end);
  if (!absent.size) return base;
  const walls = [wallId, ...absent].map((id) => model.elements[id] as Wall | undefined);
  const key = `${armKey(wallId, end)}#${[...absent].sort().join(',')}${bandKey(...walls)}`;
  const deps = [base.node, ...[...absent].map((id) => model.elements[id])];
  let hit = cache.get(key);
  if (!hit || hit.deps.length !== deps.length || !hit.deps.every((d, i) => d === deps[i])) {
    if (cache.size > 20000) cache.clear();
    hit = { deps, result: withoutAbsent(model, wallId, end, absent) };
    cache.set(key, hit);
  }
  const res = hit.result?.ends.get(armKey(wallId, end));
  return hit.result && res ? { end: res, node: hit.result } : base;
}
