// Střešní okna v řezu a pohledu (návrh střešních oken 3.3, E2): viditelná okna (kategorie otvorů, funkce
// grafiky, skrytí v pohledu) jako řezané kusy a pohledové plochy pro section/draw.ts – rám s křídly jeden
// kus, sklo zvlášť (bez šrafy, materiál okna není v knihovně).
import type { SkipLog } from '../draw-guard/skip-log.ts';
import type { Model } from '../model/types.ts';
import type { SlabOpening } from '../slab-opening/types.ts';
import { roofWindowLining } from '../roof-window/lining.ts';
import { roofWindowConvex, roofWindowMarks } from '../roof-window/section.ts';
import { partVisible } from '../style/parts.ts';
import { allSlabOpenings } from '../slab-opening/geometry.ts';
import { slabOpeningFacts } from '../slab-opening/draw.ts';
import { resolveGraphics, type ElementGraphics } from '../style/graphics.ts';
import type { ResolvedEffect } from '../style/types.ts';
import type { ViewMark } from '../window/view-marks.ts';
import { categoryState, detailOf } from '../view/effective.ts';
import { viewShows } from '../view/hidden.ts';
import { convexCut, convexProjection } from './convex-solids.ts';
import type { CutPiece } from './cut.ts';
import type { SectionFrame } from './frame.ts';
import type { Projected } from './projection.ts';
import type { Section } from './types.ts';

type Cut = { elementId: string; g: ResolvedEffect; pieces: CutPiece[] };
type Proj = Projected & { g: ElementGraphics; marks?: readonly ViewMark[] };

const markOptions = (model: Model, s: Section) => ({
  opening: partVisible(model.display, s, 'window.viewOpening'),
  hardware: partVisible(model.display, s, 'window.viewHardware'),
  detail: detailOf(model.display, s),
});

/** Řezané kusy a pohledové plochy jednoho okna (přidá do cut / proj). */
function windowItems(model: Model, s: Section, f: SectionFrame, o: SlabOpening, cut: Cut[], proj: Proj[]) {
  const g = resolveGraphics(model.display, s, slabOpeningFacts(o));
  if (!g.effect.visible) return;
  // Lemování (role „sill“) jen podle položky stylu.
  const flash = !!g.item('roofWindow.flashing');
  const solids = roofWindowConvex(model, o).filter((x) => flash || x.role !== 'sill');
  const lining = roofWindowLining(model, o);
  if (s.kind === 'section') {
    // Rám s křídly, sklo a lemování zvlášť (každý jeden kus).
    const roles = [['frame', 'bar', 'sash', 'leaf'], ['glass'], ['sill']];
    const pieces = roles.flatMap((r) =>
      convexCut(
        o.id,
        '',
        solids.filter((x) => r.includes(x.role)),
        f,
        s.range,
      ),
    );
    cut.push({ elementId: o.id, g: g.effect, pieces });
    // Vnitřní obložení jako konstrukce: šrafa a výplň materiálu (okno samo šrafu nemá, Rozhodl Code 49).
    if (lining) {
      const lp = convexCut(o.id, lining.materialId ?? '', lining.boards, f, s.range);
      cut.push({ elementId: o.id, g: { ...g.effect, hatch: 'material' }, pieces: lp });
    }
  }
  const glass = solids.filter((x) => x.role === 'glass');
  const rest = solids.filter((x) => x.role !== 'glass');
  const mainOnly = g.item('window.viewOpening')?.options['mainOnly'] === true;
  const marks = roofWindowMarks(model, o, f, { ...markOptions(model, s), mainOnly });
  // Značky leží na skle (nejširší plocha), zakrývají je jen bližší díly.
  convexProjection(o.id, glass, f, s.range).forEach((p, i) =>
    proj.push({ ...p, g, ...(i ? {} : { marks }) }),
  );
  for (const p of convexProjection(o.id, [...rest, ...(lining?.boards ?? [])], f, s.range))
    proj.push({ ...p, g });
}

/** Viditelná střešní okna v řezu / pohledu; vadné okno se přeskočí (zápis do log), ostatní zůstanou. */
export function sectionRoofWindows(
  model: Model,
  s: Section,
  f: SectionFrame,
  log?: SkipLog,
): { cut: Cut[]; proj: Proj[] } {
  const cut: Cut[] = [];
  const proj: Proj[] = [];
  if (!categoryState(model.display, s, 'opening').visible) return { cut, proj };
  for (const o of allSlabOpenings(model)) {
    if (!o.roofPlace || !o.fill || o.variant.kind !== 'main' || !viewShows(model, s, o.id)) continue;
    try {
      windowItems(model, s, f, o, cut, proj);
    } catch (e) {
      if (!log) throw e;
      log.add('slabOpening', o.id, e);
    }
  }
  return { cut, proj };
}
