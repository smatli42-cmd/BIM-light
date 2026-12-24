// Prodloužit trám k nejbližšímu trámu (pravidla-interakce: Prodloužit a oříznout). V půdorysu se hledá
// trám, který protne prodloužení osy; konec se pak zakončí k líci tohoto trámu ve 3D (zakončení „k prvku“,
// stejný uložený vztah jako Spojit prvky – konec sleduje druhý trám).
import type { PathEnd, Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Beam } from '../../beam/types.ts';
import type { Model } from '../../model/types.ts';
import { putElements } from '../../model/update.ts';
import { beamBoundaries, beamPlanPath } from '../../trim/boundaries.ts';
import { extendHit, nearerEnd, type ExtendHit } from '../../trim/plan.ts';
import type { CommandResult } from '../types.ts';
import { fail } from '../types.ts';
import { notCutAway } from './align.ts';
import { lockIfGenerated } from './shared.ts';

const isVertical = (b: Beam) => Math.hypot(b.end.x - b.start.x, b.end.y - b.start.y) < 1;

export function beamExtendHit(
  model: Model,
  b: Beam,
  pick: { end?: PathEnd; point?: Vec2 },
  only?: readonly Id[],
): ExtendHit | null {
  if (isVertical(b)) return null;
  const path = beamPlanPath(b);
  const end = pick.end ?? (pick.point ? nearerEnd(path, pick.point) : 'end');
  return extendHit(path, end, beamBoundaries(model, b.storeyId, b.id, only));
}

export function extendBeam(
  model: Model,
  b: Beam,
  pick: { end?: PathEnd; point?: Vec2 },
  only?: readonly Id[],
): CommandResult {
  if (isVertical(b))
    return fail('invalid', 'Svislý trám (sloupek) se v půdorysu neprodlužuje; použij Spojit prvky');
  const hit = beamExtendHit(model, b, pick, only);
  if (!hit) return fail('invalid', 'Ve směru trámu není žádný trám, ke kterému by se prodloužil');
  const key = hit.end === 'start' ? 'startCut' : 'endCut';
  const next = lockIfGenerated({ ...b, [key]: { kind: 'element', elementId: hit.targetId } });
  return { model: putElements(model, [notCutAway(model, next)]) };
}
