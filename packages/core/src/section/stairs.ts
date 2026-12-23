// Schodiště a zábradlí v řezu a pohledu: viditelná (hlavní model, vrstva Schodiště a zábradlí – kategorie
// stair / railing, funkce grafiky, skrytí v pohledu) jako řezané kusy a pohledové plochy pro section/draw.ts;
// stejnou cestou skříně (nábytek N2, cabinet/section.ts) a předměty (item/section.ts).
import { cabinetSectionCut, cabinetSectionProjection, sectionCabinets } from '../cabinet/section.ts';
import { itemSectionCut, itemSectionProjection, sectionItems } from '../item/section.ts';
import { sectionWorktops, worktopSectionCut, worktopSectionProjection } from '../worktop/section.ts';
import type { Model } from '../model/types.ts';
import { railingFacts } from '../railing/draw-view.ts';
import { allRailings } from '../railing/geometry.ts';
import { railingCut, railingProjection } from '../railing/section.ts';
import { resolveGraphics, type ElementGraphics } from '../style/graphics.ts';
import type { ResolvedEffect } from '../style/types.ts';
import type { CutLook } from '../layered/look.ts';
import { stairFacts } from '../stair/draw-view.ts';
import { allStairs } from '../stair/geometry.ts';
import { stairCut, stairProjection } from '../stair/section.ts';
import { solidLook } from '../stair/solid-items.ts';
import { categoryState } from '../view/effective.ts';
import { viewShows } from '../view/hidden.ts';
import type { CutPiece } from './cut.ts';
import type { SectionFrame } from './frame.ts';
import type { Projected } from './projection.ts';
import type { Section } from './types.ts';

/** `look`, `gx` = čáry a položky schodiště a zábradlí; nábytek je zatím nemá (effectLook v draw.ts). */
interface Cut {
  elementId: string;
  g: ResolvedEffect;
  pieces: CutPiece[];
  look?: CutLook;
  gx?: ElementGraphics;
}
type Proj = Projected & { g: ElementGraphics; edge?: 'stair.view' | 'railing.view' };

function railings(model: Model, s: Section, f: SectionFrame, cut: Cut[], proj: Proj[]) {
  if (!categoryState(model.display, s, 'railing').visible) return;
  for (const r of allRailings(model)) {
    if (r.variant.kind !== 'main' || !viewShows(model, s, r.id)) continue;
    const g = resolveGraphics(model.display, s, railingFacts(model, r));
    if (!g.effect.visible) continue;
    if (s.kind === 'section')
      cut.push({
        ...{ elementId: r.id, g: g.effect, gx: g, look: solidLook('railing', g) },
        pieces: railingCut(model, r, f, s.range),
      });
    for (const p of railingProjection(model, r, f, s.range)) proj.push({ ...p, g, edge: 'railing.view' });
  }
}

function cabinets(model: Model, s: Section, f: SectionFrame, cut: Cut[], proj: Proj[]) {
  for (const { c, g } of sectionCabinets(model, s)) {
    // Řez nábytkem tlustou čarou (STAV-interier 7): vypnutá položka = obrys řezu perem pohledu.
    const eff = g.item('cabinet.cutBold') ? g.effect : { ...g.effect, cutPen: g.effect.projectionPen };
    if (s.kind === 'section')
      cut.push({ elementId: c.id, g: eff, pieces: cabinetSectionCut(model, c, f, s, g) });
    for (const p of cabinetSectionProjection(model, c, f, s, g)) proj.push({ ...p, g });
  }
  for (const { it, g } of sectionItems(model, s)) {
    if (s.kind === 'section')
      cut.push({ elementId: it.id, g: g.effect, pieces: itemSectionCut(model, it, f, s) });
    for (const p of itemSectionProjection(model, it, f, s)) proj.push({ ...p, g });
  }
  for (const { w, g } of sectionWorktops(model, s)) {
    const eff = g.item('cabinet.cutBold') ? g.effect : { ...g.effect, cutPen: g.effect.projectionPen };
    if (s.kind === 'section')
      cut.push({ elementId: w.id, g: eff, pieces: worktopSectionCut(model, w, f, s) });
    for (const p of worktopSectionProjection(model, w, f, s)) proj.push({ ...p, g });
  }
}

export function sectionStairs(model: Model, s: Section, f: SectionFrame) {
  const cut: Cut[] = [];
  const proj: Proj[] = [];
  railings(model, s, f, cut, proj);
  cabinets(model, s, f, cut, proj);
  if (!categoryState(model.display, s, 'stair').visible) return { cut, proj };
  for (const st of allStairs(model)) {
    if (st.variant.kind !== 'main' || !viewShows(model, s, st.id)) continue;
    const g = resolveGraphics(model.display, s, stairFacts(model, st));
    if (!g.effect.visible) continue;
    if (s.kind === 'section') {
      const look = solidLook('stair', g);
      const pieces = stairCut(model, st, f, s.range, look.layer !== null);
      cut.push({ elementId: st.id, g: g.effect, gx: g, look, pieces });
    }
    for (const p of stairProjection(model, st, f, s.range)) proj.push({ ...p, g, edge: 'stair.view' });
  }
  return { cut, proj };
}
