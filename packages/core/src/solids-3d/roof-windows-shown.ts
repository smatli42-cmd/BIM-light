// Která střešní okna 3D pohled ukáže, i když střecha vidět není (uživatel 2026-12-28, jako Revit): skrytá vrstva
// střech, styl nebo pravidlo skryje jen střechu. Skrytí konkrétní střechy (v pohledu, izolace, varianta, přepis
// jejího vzhledu) a filtr rekonstrukce skryjí i její okna – okno bez hostitele by viselo ve vzduchu.
import type { Model } from '../model/types.ts';
import { allRoofs } from '../roof/queries.ts';
import type { Roof } from '../roof/types.ts';
import type { SlabOpening } from '../slab-opening/types.ts';
import { elementFacts, matches } from '../style/conditions.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { phaseFilterOf } from '../view/effective.ts';
import { viewShows } from '../view/hidden.ts';
import type { GraphicView } from '../view/types.ts';
import { roofWindowsOf } from './fill-solids-3d.ts';

/** Patro přepisu jednoho prvku; nižší patra platí pro celou kategorii (vrstva, styl, pravidlo). */
const OWN_LEVEL = 5;

/** Skrývá filtr rekonstrukce tuto střechu? Rozhoduje první pravidlo filtru, které o viditelnosti mluví. */
function hiddenByPhase(model: Model, view: GraphicView, roof: Roof): boolean {
  const { rules, overrideCombinations } = model.display;
  const facts = elementFacts(model, roof);
  const ids = overrideCombinations[phaseFilterOf(model.display, view) ?? '']?.ruleIds ?? [];
  const first = ids
    .map((id) => rules[id])
    .find(
      (r) =>
        r && !r.disabled && r.effect.visible !== undefined && r.conditions.every((c) => matches(c, facts)),
    );
  return first?.effect.visible === false;
}

/** Je střecha skrytá sama za sebe, ne jen se všemi střechami? */
function hiddenItself(model: Model, view: GraphicView, roof: Roof): boolean {
  if (roof.variant.kind !== 'main') return true;
  const { effect, why } = resolveGraphics(model.display, view, elementFacts(model, roof));
  if (effect.visible) return false;
  return why.visible.level >= OWN_LEVEL || hiddenByPhase(model, view, roof);
}

/** Střešní okna pohledu ve střechách, které projdou `inScope`; vlastní vrstvu a pravidla okna řeší `roofFill3d`. */
export function shownRoofWindows(
  model: Model,
  view: GraphicView,
  inScope: (roof: Roof) => boolean,
): SlabOpening[] {
  return allRoofs(model)
    .filter((r) => inScope(r))
    .flatMap((r) => {
      const own = roofWindowsOf(model, r).filter((o) => viewShows(model, view, o.id));
      return own.length && !hiddenItself(model, view, r) ? own : [];
    });
}
