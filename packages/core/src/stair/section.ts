// Schodiště v řezu a pohledu (katalog-schodiste 26): tělesa stupňů a podest (solids.ts) proříznutá svislou
// rovinou řezu = průřez ramene (zuby stupňů + deska) se šrafou materiálu konstrukce; část za rovinou do hloubky
// pohledu = pohledové plochy po tělesech (hrany stupňů, zakrývání). Společný mechanismus konvexních těles
// v `section/convex-solids.ts` (i zábradlí).
import { steelFill } from '../beam/csn.ts';
import { STEEL_HATCH_ID } from '../beam/library-steel.ts';
import type { Primitive } from '../drawing/primitives.ts';
import type { Model } from '../model/types.ts';
import type { ElementGraphics } from '../style/graphics.ts';
import { convexCut, convexProjection } from '../section/convex-solids.ts';
import type { CutPiece } from '../section/cut.ts';
import type { SectionFrame } from '../section/frame.ts';
import type { Projected } from '../section/projection.ts';
import type { SectionRange } from '../section/types.ts';
import { soffitOf } from './solid-edges.ts';
import { stairAllSolids } from './solids-all.ts';
import type { StairSolid } from './solids.ts';
import type { Stair } from './types.ts';

const solidsOf = (model: Model, s: Stair): StairSolid[] => stairAllSolids(model, s);

/** Průřez schodiště rovinou řezu (po úsecích zalomeného řezu); `parts` = díly skladby zvlášť (stair.layers). */
export function stairCut(
  model: Model,
  s: Stair,
  f: SectionFrame,
  range: SectionRange | null,
  parts = true,
): CutPiece[] {
  // Průřez po materiálech dílů (ocel schodnic, dřevo nášlapů, ŽB deska) se šrafou každého materiálu.
  // Bez hranic dílů: jeden obrys se šrafou nosného materiálu typu (obklad se nerozlišuje, K2).
  const type = model.stairTypes?.[s.typeId];
  const fallback = type?.materialId ?? '';
  const merge = !parts && !!type?.assembly?.parts.length;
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
  const base = model.stairTypes?.[s.typeId]?.materialId ?? '';
  return convexProjection(s.id, solidsOf(model, s), f, range, (x) => {
    const run = soffitOf(x.key);
    return { material: x.materialId ?? base, ...(run && { soffit: run }) };
  });
}

/**
 * Ocelové díly schodiště a zábradlí v řezu (S5a, ČSN 01 3420 – průřezy kovů malé tloušťky se vyčerní; stejné
 * pravidlo jako ocelový trám): plná výplň barvou čar nad šrafou, položky stair.steelFill a railing.steelFill.
 */
export function stairSteelFills(
  model: Model,
  items: readonly { elementId: string; gx?: ElementGraphics; pieces: readonly CutPiece[] }[],
): Primitive[] {
  const steel = (id: string) => model.materials[id]?.hatchId === STEEL_HATCH_ID;
  return items.flatMap(({ elementId, gx, pieces }) => {
    const kind = model.stairs?.[elementId] ? 'stair' : model.railings?.[elementId] ? 'railing' : null;
    if (!kind || !gx?.item(`${kind}.steelFill`)) return [];
    return pieces
      .filter((p) => steel(p.materialId))
      .flatMap((p) => p.shapes.flatMap((sh) => steelFill(sh, gx.effect.lineColor, elementId)));
  });
}
