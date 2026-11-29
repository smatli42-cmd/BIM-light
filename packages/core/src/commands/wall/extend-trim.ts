// Prodloužit / Oříznout stěnu k hranici (pravidla-interakce: Prodloužit a oříznout). Konec stěny se posune
// po nosné čáře (u oblouku po kružnici) na líc hranice a uloží se napojení T (základ 24: konec ATSTART /
// ATEND na ATPATH hranice), ne jen shoda souřadnic. Střední část se vyřízne rozdělením stěny.
import {
  endPoint,
  paramOf,
  pathIntersections,
  withEnd,
  type PathEnd,
  type Vec2,
} from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { putElements, putRelations, removeRelations } from '../../model/update.ts';
import type { WallConnection } from '../../relation/types.ts';
import { wallBoundaries } from '../../trim/boundaries.ts';
import {
  extendHit,
  nearerEnd,
  trimPlan,
  type ExtendHit,
  type TrimCut,
  type TrimResult,
} from '../../trim/plan.ts';
import { canJoinStatus } from '../../wall/auto-connect.ts';
import { connectionsOf, endToType, findWall, sidesFor, typeToEnd } from '../../wall/queries.ts';
import type { Wall } from '../../wall/types.ts';
import { wallOf } from '../lookup.ts';
import type { CommandContext, CommandResult } from '../types.ts';
import { fail } from '../types.ts';
import { withCrossings } from './create.ts';
import { assertPath } from './shared.ts';
import { wallSplit } from './split.ts';
import { cornerCut, cornerTo } from './trim-corner.ts';

/** Vztahy, které po změně dráhy už neplatí: konec cizí stěny mimo dráhu, kříž bez průsečíku. */
function staleRelations(m: Model, w: Wall): Id[] {
  const out: Id[] = [];
  for (const c of connectionsOf(m, w.id)) {
    const { own, other } = sidesFor(c, w.id);
    if (own.at !== 'ATPATH') continue;
    const o = findWall(m, other.wallId);
    if (!o) continue;
    const oe = typeToEnd(other.at);
    if (oe) {
      const t = paramOf(w.path, endPoint(o.path, oe));
      if (t < -1e-3 || t > 1 + 1e-3) out.push(c.id);
    } else if (!pathIntersections(w.path, o.path, 1).length) out.push(c.id);
  }
  return out;
}

/**
 * Posune konec stěny na bod hranice a napojí ho na ni v T. Dosavadní napojení toho konce a vztah
 * s hranicí (např. kříž) se nahradí; vztahy, které ztratily smysl, se smažou.
 */
export function wallEndTo(
  model: Model,
  wallId: Id,
  end: PathEnd,
  point: Vec2,
  targetId: Id,
  ctx: CommandContext,
): CommandResult {
  const w = wallOf(model, wallId);
  const moved: Wall = { ...w, path: withEnd(w.path, end, point) };
  assertPath(moved.path);
  const drop = connectionsOf(model, w.id).filter((c) => {
    const { own, other } = sidesFor(c, w.id);
    return own.at === endToType(end) || other.wallId === targetId;
  });
  let m = putElements(
    removeRelations(
      model,
      drop.map((c) => c.id),
    ),
    [moved],
  );
  m = removeRelations(m, staleRelations(m, moved));
  const target = findWall(m, targetId);
  if (!target || !canJoinStatus(target.status, w.status)) return { model: m };
  const rel: WallConnection = {
    id: ctx.newId(),
    kind: 'wall-connection',
    relating: { wallId: targetId, at: 'ATPATH' },
    related: { wallId: w.id, at: endToType(end) },
  };
  return { model: putRelations(m, [rel]), created: [rel.id] };
}

/** Kam se stěna prodlouží (konec zadaný, nebo bližší k bodu); `only` = povolené hranice. */
export function wallExtendHit(
  model: Model,
  w: Wall,
  pick: { end?: PathEnd; point?: Vec2 },
  only?: readonly Id[],
): ExtendHit | null {
  const end = pick.end ?? (pick.point ? nearerEnd(w.path, pick.point) : 'end');
  return extendHit(w.path, end, wallBoundaries(model, w.storeyId, w.id, only));
}

/** Plán oříznutí; řez u konce stěny napojené v T se změní na roh L (trim-corner.ts). */
export function wallTrimPlan(model: Model, w: Wall, point: Vec2, only?: readonly Id[]): TrimResult {
  const plan = trimPlan(w.path, point, wallBoundaries(model, w.storeyId, w.id, only));
  const c = (cut: TrimCut) => cornerCut(model, w, cut);
  if (plan.mode === 'start' || plan.mode === 'end') return { ...plan, cut: c(plan.cut) };
  if (plan.mode === 'middle') return { ...plan, before: c(plan.before), after: c(plan.after) };
  return plan;
}

/** Zkrácení konce k řezu: do rohu L, nebo na líc hranice s napojením T. */
function cutEnd(model: Model, wallId: Id, end: PathEnd, cut: TrimCut, ctx: CommandContext): CommandResult {
  if (!cut.corner) return wallEndTo(model, wallId, end, cut.point, cut.targetId, ctx);
  const r = cornerTo(model, wallId, end, { ...cut, corner: cut.corner }, ctx);
  return { ...r, model: removeRelations(r.model, staleRelations(r.model, wallOf(r.model, wallId))) };
}

export function extendWall(
  model: Model,
  w: Wall,
  pick: { end?: PathEnd; point?: Vec2 },
  ctx: CommandContext,
  only?: readonly Id[],
): CommandResult {
  const hit = wallExtendHit(model, w, pick, only);
  if (!hit) return fail('invalid', 'Ve směru stěny není žádná stěna, ke které by se prodloužila');
  return wallEndTo(model, w.id, hit.end, hit.point, hit.targetId, ctx);
}

export function trimWall(
  model: Model,
  w: Wall,
  point: Vec2,
  ctx: CommandContext,
  only?: readonly Id[],
): CommandResult {
  const plan = wallTrimPlan(model, w, point, only);
  if (plan.mode === 'inside')
    return fail('invalid', 'Klikni na část stěny, která se má odstranit, ne na místo průsečíku');
  if (plan.mode === 'none') return fail('invalid', 'Stěnu žádný prvek neprotíná, není k čemu ji oříznout');
  if (plan.mode === 'start' || plan.mode === 'end') return cutEnd(model, w.id, plan.mode, plan.cut, ctx);
  const split = wallSplit.run(model, { wallId: w.id, point }, ctx);
  const [bId, joinId] = split.created ?? [];
  if (!bId) return fail('invalid', 'Stěnu nejde rozdělit');
  const m0 = joinId ? removeRelations(split.model, [joinId]) : split.model;
  const a = cutEnd(m0, w.id, 'end', plan.before, ctx);
  const b = cutEnd(a.model, bId, 'start', plan.after, ctx);
  // Kříže X za vyříznutým úsekem patří druhé části (rozdělení je nechalo první).
  const crossed = withCrossings(b.model, wallOf(b.model, bId), ctx.newId);
  return { model: crossed, created: [bId, ...(a.created ?? []), ...(b.created ?? [])] };
}
