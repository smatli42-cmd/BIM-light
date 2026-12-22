// Značka řezu v půdorysu (české zvyklosti, ČSN 01 3130): na koncích krátké velmi tlusté úsečky, mezi nimi
// tenká čerchovaná čára, u obou konců šipka ve směru pohledu a písmeno řezu. Je to anotace: viditelnost
// podle skupiny anotací řezu (základ 28), pera a barva z funkce grafiky (kategorie značek, základ 11),
// velikosti na papíře (základ 29) odvozené od výšky popisu. Kreslí se v půdorysech podlaží, která řez
// protíná (podle rozsahu výšky; bez rozsahu ve všech). Pohledy (fasády) značku v půdorysu nemají.
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import { add, dist, mul, norm, sub, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { resolveGraphics, type ElementGraphics } from '../style/graphics.ts';
import type { ResolvedEffect } from '../style/types.ts';
import { annotationState } from '../view/effective.ts';
import { sectionSubject } from '../view/item-layer.ts';
import type { View } from '../view/types.ts';
import { annotationFacts } from './facts.ts';
import { sectionFrame } from './frame.ts';
import type { Section } from './types.ts';
import { each, type SkipLog } from '../draw-guard/skip-log.ts';
import { MARK_SIZES, placeEnd, type MarkRect } from './mark-place.ts';

export { MARK_SIZES };

/** Protíná řez podlaží pohledu? */
export function sectionOnStorey(model: Model, s: Section, storeyId: string): boolean {
  const st = model.storeys[storeyId];
  if (!st || !s.range) return !!st;
  return s.range.bottom < st.elevation + st.height && s.range.top > st.elevation;
}

function arrow(at: Vec2, look: Vec2, h: number, g: ResolvedEffect, stroke: Stroke): Primitive[] {
  const tip = add(at, mul(look, MARK_SIZES.arrow * h));
  const side = { x: -look.y, y: look.x };
  const back = sub(tip, mul(look, MARK_SIZES.head * h * 1.6));
  const head = [
    tip,
    add(back, mul(side, MARK_SIZES.head * h * 0.5)),
    sub(back, mul(side, MARK_SIZES.head * h * 0.5)),
  ];
  return [
    { kind: 'line', points: [at, tip], closed: false, stroke, source: { role: 'šipka řezu' } },
    { kind: 'fill', polygon: head, color: g.lineColor, transparency: 0, source: { role: 'šipka řezu' } },
  ];
}

/** Tlusté úsečky na koncích a u každého zalomení (do obou směrů), česky „zalomení vyznačit tlustě“. */
function tickLines(pts: readonly Vec2[], len: number): (readonly [Vec2, Vec2])[] {
  const out: [Vec2, Vec2][] = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i] as Vec2;
    for (const q of [pts[i - 1], pts[i + 1]]) {
      if (!q) continue;
      const l = Math.min(len * (i === 0 || i === pts.length - 1 ? 1 : 0.5), dist(p, q) / 3);
      out.push([p, add(p, mul(norm(sub(q, p)), l))]);
    }
  }
  return out;
}

const markGraphics = (model: Model, view: View, s: Section) =>
  resolveGraphics(
    model.display,
    view,
    annotationFacts(s.id, 'symbol', sectionSubject(s), s.annotationLayerId),
  );

/**
 * Úsečky značky, za které se řez v půdorysu chytá: celá čára, nebo jen konce a zalomení, když je čára mezi nimi
 * vypnutá (položka section.markLine) – neviditelná čára nebere klik prvkům pod sebou.
 */
export function sectionMarkLines(model: Model, view: View, s: Section): (readonly [Vec2, Vec2])[] {
  if (!markGraphics(model, view, s).item('section.markLine'))
    return tickLines(s.points, MARK_SIZES.end * model.display.paperSizes.labelText * view.scale);
  return s.points.slice(1).map((b, i) => [s.points[i] as Vec2, b] as const);
}

/** Značka jednoho řezu v měřítku pohledu. */
export function drawSectionMark(
  s: Section,
  gx: ElementGraphics,
  scale: number,
  labelText: number,
  taken: MarkRect[] = [],
): Primitive[] {
  const g = gx.effect;
  if (!g.visible) return [];
  const h = labelText * scale;
  const f = sectionFrame(s);
  const pts = s.points;
  const thick: Stroke = { pen: g.cutPen, color: g.lineColor, lineType: 'solid' };
  const trace = gx.item('section.markLine');
  const src = { elementId: s.id, role: 'značka řezu' };
  const out: Primitive[] = trace
    ? [{ kind: 'line', points: pts, closed: false, stroke: trace.stroke, source: src }]
    : [];
  for (const points of tickLines(pts, MARK_SIZES.end * h))
    out.push({ kind: 'line', points, closed: false, stroke: thick, source: src });
  const n = pts.length;
  const ends: [Vec2, Vec2][] = [
    [pts[0] as Vec2, norm(sub(pts[0] as Vec2, pts[1] as Vec2))],
    [pts[n - 1] as Vec2, norm(sub(pts[n - 1] as Vec2, pts[n - 2] as Vec2))],
  ];
  const thin: Stroke = { pen: g.projectionPen, color: g.lineColor, lineType: 'solid' };
  for (const [end, dir] of ends) {
    // Překryv s jinou značkou: ozdoba konce se posune po přímce řezu ven a k řezu ji vede odkazová čára.
    const p = placeEnd(end, dir, f.look, h, s.mark, taken);
    if (dist(p, end) > 1e-6)
      out.push({
        kind: 'line',
        points: [end, p],
        closed: false,
        stroke: thin,
        source: { ...src, role: 'odkaz značky řezu' },
      });
    out.push(...arrow(p, f.look, h, g, thin));
    const at = add(p, mul(f.look, (MARK_SIZES.arrow + MARK_SIZES.letter * 0.7) * h));
    out.push({
      kind: 'text',
      at,
      text: s.mark,
      heightMm: labelText * MARK_SIZES.letter,
      angle: 0,
      bold: true,
      color: g.lineColor,
      source: src,
    });
  }
  return out;
}

/** Značky všech řezů viditelných v půdorysu pohledu. */
export function drawSectionMarks(model: Model, view: View, log?: SkipLog): Primitive[] {
  const taken: MarkRect[] = [];
  return Object.values(model.sections ?? {}).flatMap(
    each(log, 'section', (s) => {
      if (s.kind !== 'section' || !sectionOnStorey(model, s, view.storeyId)) return [];
      if (!annotationState(model.display, view, sectionSubject(s), s.annotationLayerId).visible) return [];
      const g = markGraphics(model, view, s);
      return drawSectionMark(s, g, view.scale, model.display.paperSizes.labelText, taken);
    }),
  );
}
