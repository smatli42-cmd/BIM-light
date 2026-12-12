// Předměty v kresbě půdorysu (návrh volného nábytku 4.2): pohled shora (rovina řezu je neřeže – Rozhodl Code 3),
// značka podle podrobnosti pohledu, vrstva Nábytek, skrytí v pohledu, pero a čára z funkce grafiky.
import { each, type SkipLog } from '../draw-guard/skip-log.ts';
import type { Primitive } from '../drawing/primitives.ts';
import type { Model } from '../model/types.ts';
import { variantKey, type ElementFacts } from '../style/conditions.ts';
import { resolveGraphics, type ElementGraphics } from '../style/graphics.ts';
import { categoryState, detailOf } from '../view/effective.ts';
import { viewShows } from '../view/hidden.ts';
import type { View } from '../view/types.ts';
import { itemFrame, itemShape, itemToPlan } from './frame.ts';
import type { Item, SymbolLine } from './types.ts';

export function itemFacts(m: Model, it: Item): ElementFacts {
  const t = m.itemTypes?.[it.typeId];
  return {
    id: it.id,
    category: it.category,
    discipline: it.discipline,
    status: it.status,
    variant: variantKey(it.variant),
    typeId: it.typeId,
    materialIds: Object.values(t?.materials ?? {}).filter((x): x is string => !!x),
  };
}

export const allItems = (m: Model): Item[] => Object.values(m.items ?? {});

/** Čára značky jako primitivum; `at` převede bod značky na výkres. */
export function itemLine(
  l: SymbolLine,
  gx: ElementGraphics,
  id: string,
  at: (p: { x: number; y: number }) => { x: number; y: number },
): Primitive[] {
  const stroke = gx.item(`item.${l.role}` as const)?.stroke;
  if (!stroke) return [];
  const src = { elementId: id, role: `předmět ${l.role}` };
  return [{ kind: 'line', points: l.points.map(at), closed: l.closed, stroke, source: src }];
}

export function drawItemPlan(m: Model, it: Item, gx: ElementGraphics, view: View): Primitive[] {
  const s = itemShape(m, it);
  if (!s || !gx.effect.visible) return [];
  const f = itemFrame(m, it, s.width);
  return s.plan[detailOf(m.display, view)].flatMap((l) =>
    itemLine(l, gx, it.id, (p) => itemToPlan(f, p.x, p.y)),
  );
}

export function drawItems(m: Model, view: View, log?: SkipLog): Primitive[] {
  if (!categoryState(m.display, view, 'furniture').visible) return [];
  return allItems(m)
    .filter((it) => it.storeyId === view.storeyId && it.variant.kind === 'main' && viewShows(m, view, it.id))
    .flatMap(
      each(log, 'item', (it) =>
        drawItemPlan(m, it, resolveGraphics(m.display, view, itemFacts(m, it)), view),
      ),
    );
}
