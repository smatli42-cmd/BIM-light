// Pracovní deska v řezu a pohledu (E4e): z 3D těles stejnou cestou jako skříň a předmět (convex-solids.ts) –
// protnutá rovinou řezu = řezaný kus se šrafou materiálu, za rovinou průmět do hloubky pohledu. Průmět
// celé desky je jedna plocha (sjednocená), aby švy konvexních částí nebyly v pohledu vidět.
import { unionAll } from '../covering/polygon.ts';
import type { Model } from '../model/types.ts';
import { convexCut, convexProjection } from '../section/convex-solids.ts';
import type { CutPiece } from '../section/cut.ts';
import { sheetSolids } from '../piece-drawing/turn.ts';
import type { SectionFrame } from '../section/frame.ts';
import type { Projected } from '../section/projection.ts';
import type { Section } from '../section/types.ts';
import { resolveGraphics, type ElementGraphics } from '../style/graphics.ts';
import { subjectState } from '../view/effective.ts';
import { viewShows } from '../view/hidden.ts';
import { worktopFacts } from './draw-view.ts';
import { allWorktops } from './geometry.ts';
import { worktopSolids } from './solids.ts';
import type { Worktop } from './types.ts';

/** Desky, které řez / pohled ukáže, s grafikou. */
export function sectionWorktops(m: Model, s: Section): { w: Worktop; g: ElementGraphics }[] {
  if (!subjectState(m.display, s, { kind: 'cabinet', category: 'furniture' }).visible) return [];
  return allWorktops(m).flatMap((w) => {
    if (w.variant.kind !== 'main' || !viewShows(m, s, w.id)) return [];
    const g = resolveGraphics(m.display, s, worktopFacts(w));
    return g.effect.visible ? [{ w, g }] : [];
  });
}

export const worktopSectionCut = (m: Model, w: Worktop, f: SectionFrame, s: Section): CutPiece[] =>
  convexCut(w.id, w.materialId ?? '', sheetSolids(f, worktopSolids(m, w)), f, s.range);

/** Průmět desky za rovinou: jedna plocha s nejbližší hloubkou. */
export function worktopSectionProjection(m: Model, w: Worktop, f: SectionFrame, s: Section): Projected[] {
  const ps = convexProjection(w.id, sheetSolids(f, worktopSolids(m, w)), f, s.range);
  if (ps.length < 2) return ps;
  const shapes = ps.slice(1).reduce((acc, p) => unionAll(acc, p.shapes), [...(ps[0]?.shapes ?? [])]);
  return [{ elementId: w.id, depth: Math.min(...ps.map((p) => p.depth)), shapes }];
}
