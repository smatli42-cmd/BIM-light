// Schodiště v řezu a pohledu: viditelná (hlavní model, vrstva Schodiště a zábradlí, funkce grafiky, skrytí
// v pohledu) jako řezané kusy a pohledové plochy pro section/draw.ts.
import type { Model } from '../model/types.ts';
import { resolveGraphics } from '../style/graphics.ts';
import type { ResolvedEffect } from '../style/types.ts';
import { stairFacts } from '../stair/draw-view.ts';
import { allStairs } from '../stair/geometry.ts';
import { stairCut, stairProjection } from '../stair/section.ts';
import { categoryState } from '../view/effective.ts';
import { viewShows } from '../view/hidden.ts';
import type { CutPiece } from './cut.ts';
import type { SectionFrame } from './frame.ts';
import type { Projected } from './projection.ts';
import type { Section } from './types.ts';

export function sectionStairs(model: Model, s: Section, f: SectionFrame) {
  const cut: { elementId: string; g: ResolvedEffect; pieces: CutPiece[] }[] = [];
  const proj: (Projected & { g: ResolvedEffect })[] = [];
  if (!categoryState(model.display, s, 'stair').visible) return { cut, proj };
  for (const st of allStairs(model)) {
    if (st.variant.kind !== 'main' || !viewShows(model, s, st.id)) continue;
    const g = resolveGraphics(model.display, s, stairFacts(model, st)).effect;
    if (!g.visible) continue;
    if (s.kind === 'section') cut.push({ elementId: st.id, g, pieces: stairCut(model, st, f, s.range) });
    for (const p of stairProjection(model, st, f, s.range)) proj.push({ ...p, g });
  }
  return { cut, proj };
}
