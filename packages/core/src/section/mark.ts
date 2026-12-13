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

/** Násobky výšky popisu: délka tlusté úsečky, délka šipky, hrot, výška písmene. */
export const MARK_SIZES = { end: 3, arrow: 2.4, head: 0.8, letter: 2 } as const;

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

/** Značka jednoho řezu v měřítku pohledu. */
export function drawSectionMark(
  s: Section,
  gx: ElementGraphics,
  scale: number,
  labelText: number,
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
  // Tlusté úsečky na koncích a u každého zalomení (do obou směrů), česky „zalomení vyznačit tlustě“.
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i] as Vec2;
    for (const q of [pts[i - 1], pts[i + 1]]) {
      if (!q) continue;
      const len = Math.min(MARK_SIZES.end * h * (i === 0 || i === pts.length - 1 ? 1 : 0.5), dist(p, q) / 3);
      out.push({
        kind: 'line',
        points: [p, add(p, mul(norm(sub(q, p)), len))],
        closed: false,
        stroke: thick,
        source: src,
      });
    }
  }
  const ends = [pts[0] as Vec2, pts[pts.length - 1] as Vec2];
  for (const p of ends) {
    out.push(...arrow(p, f.look, h, g, { pen: g.projectionPen, color: g.lineColor, lineType: 'solid' }));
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
  return Object.values(model.sections ?? {}).flatMap(
    each(log, 'section', (s) => {
      if (s.kind !== 'section' || !sectionOnStorey(model, s, view.storeyId)) return [];
      if (!annotationState(model.display, view, sectionSubject(s), s.annotationLayerId).visible) return [];
      const g = resolveGraphics(
        model.display,
        view,
        annotationFacts(s.id, 'symbol', sectionSubject(s), s.annotationLayerId),
      );
      return drawSectionMark(s, g, view.scale, model.display.paperSizes.labelText);
    }),
  );
}
