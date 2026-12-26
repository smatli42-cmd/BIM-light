// Skříně v kresbě půdorysu: skříně podlaží pohledu (hlavní model), vrstva Nábytek (kategorie furniture),
// skrytí v pohledu a funkce grafiky.
import { each, type SkipLog } from '../draw-guard/skip-log.ts';
import type { Primitive } from '../drawing/primitives.ts';
import type { Model } from '../model/types.ts';
import { variantKey, type ElementFacts } from '../style/conditions.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { subjectState } from '../view/effective.ts';
import { viewShows } from '../view/hidden.ts';
import type { View } from '../view/types.ts';
import { drawCabinetPlan } from './draw.ts';
import { drawProfilePartsPlan } from './draw-shaped.ts';
import { drawCustomPartsPlan } from './custom-part-section.ts';
import { drawFittingsPlan } from './fitting-plan.ts';
import { drawPathPartsPlan } from './path-parts-draw.ts';
import { drawLegsPlan } from './leg-solids.ts';
import { drawRailsPlan } from './rail-solids.ts';
import { drawHardwarePlan } from './hardware-draw.ts';
import { cabinetFrame } from './frame.ts';
import { cabinetMaterialIds } from './materials.ts';
import { cabinetCut } from './solids.ts';
import type { Cabinet } from './types.ts';

/** Fakta o skříni pro funkci grafiky. */
export function cabinetFacts(c: Cabinet, model?: Model): ElementFacts {
  return {
    id: c.id,
    category: c.category,
    discipline: c.discipline,
    status: c.status,
    variant: variantKey(c.variant),
    typeId: '',
    materialIds: cabinetMaterialIds(c, model),
    layer: { kind: 'cabinet', category: c.category },
  };
}

export const allCabinets = (model: Model): Cabinet[] => Object.values(model.cabinets ?? {});

export function drawCabinets(model: Model, view: View, log?: SkipLog): Primitive[] {
  if (!subjectState(model.display, view, { kind: 'cabinet', category: 'furniture' }).visible) return [];
  return allCabinets(model)
    .filter((c) => c.storeyId === view.storeyId && c.variant.kind === 'main' && viewShows(model, view, c.id))
    .flatMap(
      each(log, 'cabinet', (c) => {
        const gx = resolveGraphics(model.display, view, cabinetFacts(c, model));
        // Zaklopení šikminy jen u kresby dílců (výpočet pod střechou není zadarmo).
        const cover = gx.item('cabinet.boards') ? cabinetCut(model, c).cover : [];
        const f = cabinetFrame(model, c);
        if (!gx.effect.visible) return [];
        return [
          ...drawCabinetPlan(c, f, gx, cover),
          ...drawLegsPlan(model, c, f, gx),
          ...drawRailsPlan(model, c, f, gx),
          ...drawHardwarePlan(model, c, f, gx),
          ...drawProfilePartsPlan(model, c, f, gx),
          ...drawPathPartsPlan(model, c, f, gx),
          ...drawCustomPartsPlan(model, c, gx),
          ...drawFittingsPlan(c, f, gx),
        ];
      }),
    );
}
