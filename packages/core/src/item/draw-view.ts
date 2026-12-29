// Předměty v kresbě půdorysu (návrh volného nábytku 4.2): pohled shora (rovina řezu je neřeže – Rozhodl Code 3),
// značka podle podrobnosti pohledu (vlastní značka typu nebo generovaná – symbol.ts), vrstva Nábytek, skrytí
// v pohledu, pero, čára a barva výplně z funkce grafiky.
import { keyholePolygon, straightRing } from '../drafting/path.ts';
import { each, type SkipLog } from '../draw-guard/skip-log.ts';
import type { Primitive } from '../drawing/primitives.ts';
import type { Model } from '../model/types.ts';
import { variantKey, type ElementFacts } from '../style/conditions.ts';
import { resolveGraphics, type ElementGraphics } from '../style/graphics.ts';
import { subjectState, detailOf } from '../view/effective.ts';
import { viewShows } from '../view/hidden.ts';
import type { View } from '../view/types.ts';
import { itemFrame, itemShape, itemToPlan } from './frame.ts';
import { asHidden, panelCovered } from './panel-hidden.ts';
import { hasDryerOnTop, STACKED_DRYER } from './stacked.ts';
import { itemPlanShapes, type FlatShape } from './symbol.ts';
import { LAUNDRY_FACE } from './templates/laundry.ts';
import type { Item } from './types.ts';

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
    layer: { kind: 'item', category: it.category },
  };
}

export const allItems = (m: Model): Item[] => Object.values(m.items ?? {});

/** Obrys výplně; s otvory jako jeden obrys s mostem k otvoru (stejně jako šrafa kresby 2D). */
const fillRing = (l: Extract<FlatShape, { kind: 'fill' }>) =>
  l.holes?.length ? keyholePolygon(straightRing(l.points), l.holes.map(straightRing)) : l.points;

/** Tvar značky jako primitivum; `at` převede bod soustavy předmětu na výkres. Výplň má barvu položky item.fill. */
export function itemPrimitive(
  l: FlatShape,
  gx: ElementGraphics,
  id: string,
  at: (p: { x: number; y: number }) => { x: number; y: number },
): Primitive[] {
  const stroke = gx.item(l.kind === 'fill' ? 'item.fill' : (`item.${l.role}` as const))?.stroke;
  if (!stroke) return [];
  const source = { elementId: id, role: l.kind === 'fill' ? 'předmět výplň' : `předmět ${l.role}` };
  if (l.kind === 'fill')
    return l.points.length < 3
      ? []
      : [{ kind: 'fill', polygon: fillRing(l).map(at), color: stroke.color, transparency: 0, source }];
  return [{ kind: 'line', points: l.points.map(at), closed: l.closed, stroke, source }];
}

export function drawItemPlan(m: Model, it: Item, gx: ElementGraphics, view: View): Primitive[] {
  const s = itemShape(m, it);
  if (!s || !gx.effect.visible) return [];
  const f = itemFrame(m, it, s.width);
  const seen = itemPlanShapes(m, it, detailOf(m.display, view), s);
  const shapes = panelCovered(m, it) ? asHidden(seen) : seen;
  // Výplně pod čarami.
  const order = [...shapes.filter((x) => x.kind === 'fill'), ...shapes.filter((x) => x.kind !== 'fill')];
  const lines = order.flatMap((l) => itemPrimitive(l, gx, it.id, (p) => itemToPlan(f, p.x, p.y)));
  // Dvě zkratky pod sebou se vejdou jen mezi záda a čáru čela.
  const middle = (hasDryerOnTop(m, it) ? s.depth - LAUNDRY_FACE : s.depth) / 2;
  return [...lines, ...applianceLabel(m, it, gx, itemToPlan(f, s.width / 2, middle), f.ex)];
}

/**
 * Zkratka spotřebiče uprostřed obrysu (STAV-nabytek-spotrebice, Rozhodl Code 3): text z typu, barva a
 * viditelnost podle obrysu předmětu, výška písma popisek výkresu. Pračka se sušičkou na sobě má zkratky nad sebou.
 */
export function applianceLabel(
  m: Model,
  it: Item,
  gx: ElementGraphics,
  at: { x: number; y: number },
  ex: { x: number; y: number },
  part: 'both' | 'washer' | 'dryer' = 'both',
): Primitive[] {
  const own = m.itemTypes?.[it.typeId]?.appliance?.label?.trim();
  const two = hasDryerOnTop(m, it) && part === 'both';
  const texts = [part === 'dryer' ? '' : own, two || part === 'dryer' ? STACKED_DRYER.label : ''].filter(
    (x): x is string => !!x,
  );
  const stroke = gx.item('item.outline')?.stroke;
  if (!texts.length || !stroke) return [];
  const dir = ex.x < -1e-9 || (Math.abs(ex.x) < 1e-9 && ex.y < 0) ? { x: -ex.x, y: -ex.y } : ex;
  const s = texts.length > 1 ? itemShape(m, it) : null;
  const step = s ? (s.depth - LAUNDRY_FACE) / 4 : 0;
  return texts.map((text, i): Primitive => {
    const up = step * (1 - 2 * i);
    return {
      kind: 'text',
      at: { x: at.x - dir.y * up, y: at.y + dir.x * up },
      text,
      heightMm: m.display.paperSizes.labelText,
      angle: Math.atan2(dir.y, dir.x),
      color: stroke.color,
      source: { elementId: it.id, role: 'zkratka spotřebiče' },
    };
  });
}

export function drawItems(m: Model, view: View, log?: SkipLog): Primitive[] {
  if (!subjectState(m.display, view, { kind: 'item', category: 'furniture' }).visible) return [];
  return allItems(m)
    .filter((it) => it.storeyId === view.storeyId && it.variant.kind === 'main' && viewShows(m, view, it.id))
    .flatMap(
      each(log, 'item', (it) =>
        drawItemPlan(m, it, resolveGraphics(m.display, view, itemFacts(m, it)), view),
      ),
    );
}
