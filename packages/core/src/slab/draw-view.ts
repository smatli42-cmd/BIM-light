// Desky v kresbě pohledu (D1): desky podlaží pohledu, hlavní model, viditelná vrstva „Desky“
// a funkce grafiky (filtr rekonstrukce, pravidla). Kreslí se pod stěnami.
import type { Primitive } from '../drawing/primitives.ts';
import type { Model } from '../model/types.ts';
import { elementFacts } from '../style/conditions.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { categoryState } from '../view/effective.ts';
import type { View } from '../view/types.ts';
import { drawSlab, slabCutRelation } from './draw.ts';
import { drawDrainage } from '../flat-roof/draw.ts';
import { wallCovers } from './plan-hidden.ts';
import { allSlabs } from './queries.ts';
import { each, type SkipLog } from '../draw-guard/skip-log.ts';
import type { Structure } from '../wall/draw-extras.ts';

export function drawSlabs(model: Model, view: View, log?: SkipLog, structure?: Structure): Primitive[] {
  if (!categoryState(model.display, view, 'slab').visible) return [];
  const slabs = allSlabs(model).filter((s) => s.storeyId === view.storeyId && s.variant.kind === 'main');
  if (!slabs.length) return [];
  const covers = wallCovers(model, view, structure);
  return slabs.flatMap(
    each(log, 'slab', (s) => {
      const g = resolveGraphics(model.display, view, elementFacts(model, s));
      const own = drawSlab(model, s, view.cutPlane, g, covers);
      // Spád ploché střechy (plocha-strecha P1): jen deska pod rovinou řezu nebo v ní (pohled shora na střechu).
      if (s.slabFunction !== 'roof' || slabCutRelation(model, s, view.cutPlane) === 'above') return own;
      return [...own, ...drawDrainage(model, s, g, view.scale, model.display.paperSizes.labelText)];
    }),
  );
}
