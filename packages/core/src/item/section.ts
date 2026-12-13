// Předmět v řezu a pohledu (STAV-predmety P2 1, uživatel 2026-12-12 „normální pohled na geometrii prvku“):
// kreslí se z 3D těles stejnou cestou jako skříň – plochy za rovinou promítnuté do hloubky pohledu (zakrývání
// podle hloubky, šikmé natočení = skutečný průmět), protnutý rovinou řezu = řezaný kus se šrafou materiálu
// role (Rozhodl Code 10). Vrstva Nábytek, skrytí v pohledu, hlavní varianta, funkce grafiky.
import type { Model } from '../model/types.ts';
import { convexCut, convexProjection } from '../section/convex-solids.ts';
import type { CutPiece } from '../section/cut.ts';
import type { SectionFrame } from '../section/frame.ts';
import type { Projected } from '../section/projection.ts';
import type { Section } from '../section/types.ts';
import { resolveGraphics, type ElementGraphics } from '../style/graphics.ts';
import { subjectState } from '../view/effective.ts';
import { viewShows } from '../view/hidden.ts';
import { allItems, itemFacts } from './draw-view.ts';
import { itemSolids } from './solids.ts';
import type { Item } from './types.ts';

/** Předměty, které řez / pohled ukáže, s grafikou. */
export function sectionItems(m: Model, s: Section): { it: Item; g: ElementGraphics }[] {
  if (!subjectState(m.display, s, { kind: 'item', category: 'furniture' }).visible) return [];
  return allItems(m).flatMap((it) => {
    if (it.variant.kind !== 'main' || !viewShows(m, s, it.id)) return [];
    const g = resolveGraphics(m.display, s, itemFacts(m, it));
    return g.effect.visible ? [{ it, g }] : [];
  });
}

/** Řezané kusy předmětu: jeden kus na materiál role (tělesa téže role se sjednotí). */
export function itemSectionCut(m: Model, it: Item, f: SectionFrame, s: Section): CutPiece[] {
  const byMat = new Map<string, ReturnType<typeof itemSolids>>();
  for (const x of itemSolids(m, it)) {
    const k = x.materialId ?? '';
    byMat.set(k, [...(byMat.get(k) ?? []), x]);
  }
  return [...byMat].flatMap(([mat, xs]) => convexCut(it.id, mat, xs, f, s.range));
}

/** Tělesa předmětu za rovinou promítnutá na výkres (plocha na těleso). */
export const itemSectionProjection = (m: Model, it: Item, f: SectionFrame, s: Section): Projected[] =>
  convexProjection(it.id, itemSolids(m, it), f, s.range);
