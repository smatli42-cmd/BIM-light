// Otvory v deskách v kresbě pohledu (D3): podlaží pohledu, hlavní model, viditelná vrstva otvorů
// a funkce grafiky. Kreslí se nad deskami.
import type { Primitive } from '../drawing/primitives.ts';
import type { Model } from '../model/types.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { categoryState } from '../view/effective.ts';
import type { View } from '../view/types.ts';
import { drawSlabOpening, slabOpeningFacts } from './draw.ts';
import { allSlabOpenings } from './geometry.ts';
import { each, type SkipLog } from '../draw-guard/skip-log.ts';
import { drawRoofWindowPlan } from '../roof-window/plan.ts';

const roofOnly = (model: Model, ids: readonly string[]) =>
  ids.length > 0 && ids.every((id) => model.elements[id]?.category === 'roof');

export function drawSlabOpenings(model: Model, view: View, log?: SkipLog): Primitive[] {
  if (!categoryState(model.display, view, 'opening').visible) return [];
  return (
    allSlabOpenings(model)
      // Otvor ve střeše (vikýř) kreslí střecha sama obrysem na horním líci (roof/draw.ts); střešní okno
      // má vlastní značku (průmět rámu, úhlopříčky, popis – roof-window/plan.ts).
      .filter((o) => o.storeyId === view.storeyId && o.variant.kind === 'main')
      .filter((o) => !!o.roofPlace || !roofOnly(model, o.hostIds))
      .flatMap(
        each(log, 'slabOpening', (o) => {
          const g = resolveGraphics(model.display, view, slabOpeningFacts(o));
          return o.roofPlace
            ? drawRoofWindowPlan(model, o, g, { scale: view.scale, sizes: model.display.paperSizes })
            : drawSlabOpening(model, o, view.cutPlane, g);
        }),
      )
  );
}
