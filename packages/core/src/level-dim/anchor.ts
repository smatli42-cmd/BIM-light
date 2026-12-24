// Vazba kóty terénu na roh stěny při úpravách (RD-72). Kóta se kreslí v rohu a uložený bod může být starší
// (stěna se mezitím posunula) – úprava proto vychází z nakresleného místa, jinak by kóta skočila zpět.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { planLevelPoint, type PlanLevelDimension } from './plan.ts';
import { cornerAt, type CornerAnchor } from './terrain.ts';

/** Bod nejdál tolik mm od rohu stěny se na něj naváže. */
export const ANCHOR_TOL = 100;

/** Kóta s uloženým bodem i textem tam, kde je teď nakreslená. */
export function drawnLevel(m: Model, d: PlanLevelDimension): PlanLevelDimension {
  if (!d.anchor) return d;
  const point = planLevelPoint(m, d);
  const [x, y] = [point.x - d.point.x, point.y - d.point.y];
  return x || y ? { ...d, point, textAt: { x: d.textAt.x + x, y: d.textAt.y + y } } : d;
}

/** Model, ve kterém mají kóty vyhovující `hit` uložený bod na nakresleném místě a vazbu podle `anchor`. */
export function settleAnchors(
  m: Model,
  hit: (d: PlanLevelDimension, a: CornerAnchor) => boolean,
  anchor: (a: CornerAnchor) => CornerAnchor | null = (a) => a,
  drawnIn: Model = m,
): Model {
  const next = Object.values(m.planLevelDims).flatMap((d) =>
    d.anchor && hit(d, d.anchor) ? [{ ...drawnLevel(drawnIn, d), anchor: anchor(d.anchor) }] : [],
  );
  if (!next.length) return m;
  return { ...m, planLevelDims: { ...m.planLevelDims, ...Object.fromEntries(next.map((d) => [d.id, d])) } };
}

/**
 * Kóta přenesená úpravou `map` (posun, otočení): jde-li s ní i její stěna, drží dál její roh, jinak se naváže
 * na roh v novém místě, nebo zůstane volná (jako `planLevelDim.move`).
 */
export function carriedLevel(
  m: Model,
  d: PlanLevelDimension,
  map: (p: Vec2) => Vec2,
  wallIds: readonly Id[] | undefined,
): PlanLevelDimension {
  const next = { ...d, point: map(d.point), textAt: map(d.textAt) };
  if (!d.anchor || wallIds?.includes(d.anchor.wallId)) return next;
  return { ...next, anchor: cornerAt(m, d.storeyId, next.point, ANCHOR_TOL) };
}
