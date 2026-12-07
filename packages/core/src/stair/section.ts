// Schodiště v řezu a pohledu (katalog-schodiste 26): tělesa stupňů a podest (solids.ts) proříznutá svislou
// rovinou řezu = průřez ramene (zuby stupňů + deska) se šrafou materiálu konstrukce; část za rovinou do hloubky
// pohledu = pohledové plochy po tělesech (hrany stupňů, zakrývání). Společný mechanismus konvexních těles
// v `section/convex-solids.ts` (i zábradlí).
import { steelCutLook, steelFill } from '../beam/csn.ts';
import { STEEL_HATCH_ID } from '../beam/library-steel.ts';
import type { Primitive } from '../drawing/primitives.ts';
import type { Model } from '../model/types.ts';
import type { Detail, ResolvedEffect } from '../style/types.ts';
import { convexCut, convexProjection } from '../section/convex-solids.ts';
import type { CutPiece } from '../section/cut.ts';
import type { SectionFrame } from '../section/frame.ts';
import type { Projected } from '../section/projection.ts';
import type { SectionRange } from '../section/types.ts';
import { stairAllSolids } from './solids-all.ts';
import type { StairSolid } from './solids.ts';
import type { Stair } from './types.ts';

const solidsOf = (model: Model, s: Stair): StairSolid[] => stairAllSolids(model, s);

/** Průřez schodiště rovinou řezu (po úsecích zalomeného řezu). */
export function stairCut(
  model: Model,
  s: Stair,
  f: SectionFrame,
  range: SectionRange | null,
  detail: Detail = 'medium',
): CutPiece[] {
  // Průřez po materiálech dílů (ocel schodnic, dřevo nášlapů, ŽB deska) se šrafou každého materiálu.
  // Skladba v hrubé podrobnosti: jeden obrys se šrafou nosného materiálu typu (obklad se nerozlišuje, K2).
  const type = model.stairTypes?.[s.typeId];
  const fallback = type?.materialId ?? '';
  const merge = detail === 'coarse' && !!type?.assembly?.parts.length;
  const byMat = new Map<string, StairSolid[]>();
  for (const x of solidsOf(model, s)) {
    const k = (merge ? fallback : (x.materialId ?? fallback)) ?? '';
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

/**
 * Ocelové díly schodiště a zábradlí v řezu (S5a, ČSN 01 3420 – průřezy kovů malé tloušťky se vyčerní; stejné
 * pravidlo jako ocelový trám, beam/csn.ts): v hrubé a střední podrobnosti plná výplň barvou čar nad šrafou.
 */
export function stairSteelFills(
  model: Model,
  items: readonly { elementId: string; g: ResolvedEffect; pieces: readonly CutPiece[] }[],
  detail: Detail,
): Primitive[] {
  if (!steelCutLook(detail).fill) return [];
  const steel = (id: string) => model.materials[id]?.hatchId === STEEL_HATCH_ID;
  return items.flatMap((it) =>
    model.stairs?.[it.elementId] || model.railings?.[it.elementId]
      ? it.pieces
          .filter((p) => steel(p.materialId))
          .flatMap((p) => p.shapes.flatMap((sh) => steelFill(sh, it.g.lineColor, it.elementId)))
      : [],
  );
}
