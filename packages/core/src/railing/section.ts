// Zábradlí v řezu a pohledu (katalog-schodiste 34): madlo, sloupky a výplň jako konvexní tělesa (solids.ts);
// průřez rovinou řezu po materiálech (ocel, sklo) se šrafou materiálu, za rovinou pohledové plochy.
import type { Model } from '../model/types.ts';
import { convexCut, convexProjection } from '../section/convex-solids.ts';
import type { CutPiece } from '../section/cut.ts';
import type { SectionFrame } from '../section/frame.ts';
import type { Projected } from '../section/projection.ts';
import type { SectionRange } from '../section/types.ts';
import { railingGeometry } from './geometry.ts';
import { railingSolids, type RailingSolid } from './solids.ts';
import type { Railing } from './types.ts';

function solidsOf(model: Model, r: Railing): RailingSolid[] {
  const g = railingGeometry(model, r);
  return typeof g === 'string' ? [] : railingSolids(g.parts);
}

export function railingCut(
  model: Model,
  r: Railing,
  f: SectionFrame,
  range: SectionRange | null,
): CutPiece[] {
  const byMat = new Map<string, RailingSolid[]>();
  for (const s of solidsOf(model, r))
    byMat.set(s.materialId ?? '', [...(byMat.get(s.materialId ?? '') ?? []), s]);
  return [...byMat].flatMap(([mat, list]) => convexCut(r.id, mat, list, f, range));
}

export function railingProjection(
  model: Model,
  r: Railing,
  f: SectionFrame,
  range: SectionRange | null,
): Projected[] {
  return convexProjection(r.id, solidsOf(model, r), f, range);
}
