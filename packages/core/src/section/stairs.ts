// Schodiště a zábradlí v řezu a pohledu: viditelná (hlavní model, vrstva Schodiště a zábradlí – kategorie
// stair / railing, funkce grafiky, skrytí v pohledu) jako řezané kusy a pohledové plochy pro section/draw.ts;
// stejnou cestou skříně, předměty a pracovní desky (furniture.ts).
import type { Model } from '../model/types.ts';
import type { CabinetPartItem } from '../cabinet/section-shapes.ts';
import { railingFacts } from '../railing/draw-view.ts';
import { allRailings } from '../railing/geometry.ts';
import { railingCut, railingProjection } from '../railing/section.ts';
import { cutGraphics, resolveGraphics, type ElementGraphics } from '../style/graphics.ts';
import type { ResolvedEffect } from '../style/types.ts';
import type { Stroke } from '../drawing/primitives.ts';
import type { CutLook } from '../layered/look.ts';
import { stairFacts } from '../stair/draw-view.ts';
import { allStairs } from '../stair/geometry.ts';
import { stairCut, stairProjection } from '../stair/section.ts';
import { solidLook } from '../stair/solid-items.ts';
import { categoryState } from '../view/effective.ts';
import { viewShows } from '../view/hidden.ts';
import type { CutPiece } from './cut.ts';
import type { SectionFrame } from './frame.ts';
import { sectionFurniture } from './furniture.ts';
import type { Projected } from './projection.ts';
import type { Section } from './types.ts';

/** `look`, `gx` = čáry a položky schodiště a zábradlí; `cutLine` = čára obrysu řezaného nábytku. */
interface Cut {
  elementId: string;
  g: ResolvedEffect;
  pieces: readonly CutPiece[];
  look?: CutLook;
  cutLine?: Stroke;
  gx?: ElementGraphics;
}
type Proj = Projected & { g: ElementGraphics; edge?: 'stair.view' | 'railing.view' | CabinetPartItem };

function railings(model: Model, s: Section, f: SectionFrame, cut: Cut[], proj: Proj[]) {
  if (!categoryState(model.display, s, 'railing').visible) return;
  for (const r of allRailings(model)) {
    if (r.variant.kind !== 'main' || !viewShows(model, s, r.id)) continue;
    const g = resolveGraphics(model.display, s, railingFacts(model, r));
    if (!g.effect.visible) continue;
    const gc = cutGraphics(g);
    if (s.kind === 'section')
      cut.push({
        ...{ elementId: r.id, g: gc.effect, gx: gc, look: solidLook('railing', gc) },
        pieces: railingCut(model, r, f, s.range),
      });
    for (const p of railingProjection(model, r, f, s.range)) proj.push({ ...p, g, edge: 'railing.view' });
  }
}

/**
 * Obrys řezaného nábytku (skříň, pracovní deska, předmět – STAV-interier 7) čárou položky „Řez nábytkem
 * tlustou čarou“ (pero, typ čáry, barva); vypnutá položka = tence perem pohledu.
 */
function furnitureCutLine(g: ElementGraphics): Stroke {
  const e = g.effect;
  const thin = { pen: e.projectionPen, color: e.lineColor, lineType: e.lineType };
  return g.item('cabinet.cutBold')?.stroke ?? thin;
}

function furniture(model: Model, s: Section, cut: Cut[], proj: Proj[]) {
  for (const x of sectionFurniture(model, s)) {
    const gc = cutGraphics(x.g);
    if (s.kind === 'section')
      cut.push({ elementId: x.id, g: gc.effect, cutLine: furnitureCutLine(gc), pieces: x.cut });
    for (const p of x.proj) proj.push({ ...p, g: x.g });
  }
}

export function sectionStairs(model: Model, s: Section, f: SectionFrame) {
  const cut: Cut[] = [];
  const proj: Proj[] = [];
  railings(model, s, f, cut, proj);
  furniture(model, s, cut, proj);
  if (!categoryState(model.display, s, 'stair').visible) return { cut, proj };
  for (const st of allStairs(model)) {
    if (st.variant.kind !== 'main' || !viewShows(model, s, st.id)) continue;
    const g = resolveGraphics(model.display, s, stairFacts(model, st));
    if (!g.effect.visible) continue;
    if (s.kind === 'section') {
      const gc = cutGraphics(g);
      const look = solidLook('stair', gc);
      const pieces = stairCut(model, st, f, s.range, look.layer !== null);
      cut.push({ elementId: st.id, g: gc.effect, gx: gc, look, pieces });
    }
    for (const p of stairProjection(model, st, f, s.range)) proj.push({ ...p, g, edge: 'stair.view' });
  }
  return { cut, proj };
}
