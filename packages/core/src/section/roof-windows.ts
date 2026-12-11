// Střešní okna v řezu a pohledu (návrh střešních oken 3.3, E2): viditelná okna (kategorie otvorů, funkce
// grafiky, skrytí v pohledu) jako řezané kusy a pohledové plochy pro section/draw.ts – rám s křídly jeden
// kus, sklo zvlášť (bez šrafy, materiál okna není v knihovně).
import type { Model } from '../model/types.ts';
import { roofWindowConvex } from '../roof-window/section.ts';
import { allSlabOpenings } from '../slab-opening/geometry.ts';
import { slabOpeningFacts } from '../slab-opening/draw.ts';
import { resolveGraphics, type ElementGraphics } from '../style/graphics.ts';
import type { ResolvedEffect } from '../style/types.ts';
import { categoryState } from '../view/effective.ts';
import { viewShows } from '../view/hidden.ts';
import { convexCut, convexProjection } from './convex-solids.ts';
import type { CutPiece } from './cut.ts';
import type { SectionFrame } from './frame.ts';
import type { Projected } from './projection.ts';
import type { Section } from './types.ts';

type Cut = { elementId: string; g: ResolvedEffect; pieces: CutPiece[] };
type Proj = Projected & { g: ElementGraphics };

export function sectionRoofWindows(model: Model, s: Section, f: SectionFrame): { cut: Cut[]; proj: Proj[] } {
  const cut: Cut[] = [];
  const proj: Proj[] = [];
  if (!categoryState(model.display, s, 'opening').visible) return { cut, proj };
  for (const o of allSlabOpenings(model)) {
    if (!o.roofPlace || !o.fill || o.variant.kind !== 'main' || !viewShows(model, s, o.id)) continue;
    const g = resolveGraphics(model.display, s, slabOpeningFacts(o));
    if (!g.effect.visible) continue;
    const solids = roofWindowConvex(model, o);
    if (s.kind === 'section') {
      const body = solids.filter((x) => x.role !== 'glass');
      const glass = solids.filter((x) => x.role === 'glass');
      const pieces = [...convexCut(o.id, '', body, f, s.range), ...convexCut(o.id, '', glass, f, s.range)];
      cut.push({ elementId: o.id, g: g.effect, pieces });
    }
    for (const p of convexProjection(o.id, solids, f, s.range)) proj.push({ ...p, g });
  }
  return { cut, proj };
}
