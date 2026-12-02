// Schodiště v řezu a pohledu (katalog-schodiste 26): tělesa stupňů a podest (solids.ts) proříznutá svislou
// rovinou řezu = průřez ramene (zuby stupňů + deska) se šrafou materiálu konstrukce; část za rovinou do hloubky
// pohledu = pohledové plochy po tělesech (hrany stupňů, zakrývání). Společný mechanismus konvexních těles
// v `section/convex-solids.ts` (i zábradlí).
import type { Model } from '../model/types.ts';
import { convexCut, convexProjection } from '../section/convex-solids.ts';
import type { CutPiece } from '../section/cut.ts';
import type { SectionFrame } from '../section/frame.ts';
import type { Projected } from '../section/projection.ts';
import type { SectionRange } from '../section/types.ts';
import { stairGeometry } from './geometry.ts';
import { stairSolids, type StairSolid } from './solids.ts';
import type { Stair } from './types.ts';

function solidsOf(model: Model, s: Stair): StairSolid[] {
  const g = stairGeometry(model, s);
  return typeof g === 'string' ? [] : stairSolids(g, s.width);
}

/** Průřez schodiště rovinou řezu (po úsecích zalomeného řezu). */
export function stairCut(model: Model, s: Stair, f: SectionFrame, range: SectionRange | null): CutPiece[] {
  // Průřez po materiálech dílů (ocel schodnic, dřevo nášlapů, ŽB deska) se šrafou každého materiálu.
  const fallback = model.stairTypes?.[s.typeId]?.materialId ?? '';
  const byMat = new Map<string, StairSolid[]>();
  for (const x of solidsOf(model, s)) {
    const k = x.materialId ?? fallback ?? '';
    byMat.set(k, [...(byMat.get(k) ?? []), x]);
  }
  return [...byMat].flatMap(([mat, list]) => convexCut(s.id, mat, list, f, range));
}

/** Stupně a podesty za rovinou řezu do hloubky pohledu promítnuté na výkres (plocha na těleso a úsek). */
export function stairProjection(
  model: Model,
  s: Stair,
  f: SectionFrame,
  range: SectionRange | null,
): Projected[] {
  return convexProjection(s.id, solidsOf(model, s), f, range);
}
