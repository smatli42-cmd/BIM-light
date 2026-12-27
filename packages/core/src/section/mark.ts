// Značka řezu v půdorysu (české zvyklosti, ČSN 01 3130): na koncích krátké velmi tlusté úsečky, mezi nimi
// tenká čerchovaná čára, u obou konců šipka ve směru pohledu a písmeno řezu. Je to anotace: viditelnost
// podle skupiny anotací řezu (základ 28), čáry a velikosti z položek kresby `section.mark*` (základy 11, 29). Kreslí se v půdorysech podlaží, která řez
// protíná (podle rozsahu výšky; bez rozsahu ve všech). Pohledy (fasády) značku v půdorysu nemají.
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import { add, dist, mul, norm, sub, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { resolveGraphics, type GraphicsResult } from '../style/graphics.ts';
import type { ItemKey } from '../style/items/catalog.ts';
import { annotationState } from '../view/effective.ts';
import { sectionSubject } from '../view/item-layer.ts';
import type { GraphicView, View } from '../view/types.ts';
import { annotationFacts } from './facts.ts';
import { sectionFrame } from './frame.ts';
import type { Section } from './types.ts';
import { each, type SkipLog } from '../draw-guard/skip-log.ts';
import { LETTER_AT, MARK_HEAD, placeEnd, type MarkRect } from './mark-place.ts';

/** Protíná řez podlaží pohledu? Řezy výkresu kusu a detaily podhledu značku řezu nemají (ani se v něm nevybírají). */
export function sectionOnStorey(model: Model, s: Section, storeyId: string): boolean {
  if (s.piece || s.ceilingDetail) return false;
  const st = model.storeys[storeyId];
  if (!st || !s.range) return !!st;
  return s.range.bottom < st.elevation + st.height && s.range.top > st.elevation;
}

function arrow(at: Vec2, look: Vec2, len: number, stroke: Stroke): Primitive[] {
  const tip = add(at, mul(look, len));
  const side = { x: -look.y, y: look.x };
  const head = len * MARK_HEAD;
  const back = sub(tip, mul(look, head * 1.6));
  const polygon = [tip, add(back, mul(side, head * 0.5)), sub(back, mul(side, head * 0.5))];
  const source = { role: 'šipka řezu' };
  return [
    { kind: 'line', points: [at, tip], closed: false, stroke, source },
    { kind: 'fill', polygon, color: stroke.color, transparency: 0, source },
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

/** Vzhled značky řezu `s` v pohledu (půdorys, čelo a půdorys výkresu kusu). */
export const markGraphics = (model: Model, view: GraphicView, s: Section) =>
  resolveGraphics(
    model.display,
    view,
    annotationFacts(s.id, 'symbol', sectionSubject(s), s.annotationLayerId),
  );

/**
 * Úsečky značky, za které se řez v půdorysu chytá: celá čára, nebo jen konce a zalomení, když je čára mezi nimi
 * vypnutá (položka section.markLine) – neviditelná čára nebere klik prvkům pod sebou. Bez konců zbývají šipky.
 */
export function sectionMarkLines(model: Model, view: View, s: Section): (readonly [Vec2, Vec2])[] {
  const g = markGraphics(model, view, s);
  if (g.item('section.markLine')) return s.points.slice(1).map((b, i) => [s.points[i] as Vec2, b] as const);
  if (g.item('section.markEnd')) return tickLines(s.points, sizeOf(g, 'section.markEnd') * view.scale);
  const part = (['section.markArrow', 'section.markLetter'] as const).find((k) => g.item(k));
  if (!part) return [];
  const out = mul(sectionFrame(s).look, sizeOf(g, part) * view.scale);
  return markEnds(s.points).map(([end]) => [end, add(end, out)] as const);
}

/** Velikost části značky na papíře (mm). */
const sizeOf = (g: GraphicsResult, key: ItemKey) => Number(g.itemState(key).options['size']);

/** Konce značky: krajní body a směr ven po přímce řezu. */
function markEnds(pts: readonly Vec2[]): [Vec2, Vec2][] {
  const n = pts.length;
  const [a, a1, b1, b] = [pts[0], pts[1], pts[n - 2], pts[n - 1]] as [Vec2, Vec2, Vec2, Vec2];
  return [
    [a, norm(sub(a, a1))],
    [b, norm(sub(b, b1))],
  ];
}

/** Značka jednoho řezu v měřítku pohledu; části jsou položky `section.mark*`. `ends` = bez čáry mezi konci. */
export function drawSectionMark(
  s: Section,
  gx: GraphicsResult,
  scale: number,
  taken: MarkRect[] = [],
  ends = false,
): Primitive[] {
  if (!gx.effect.visible) return [];
  const { look } = sectionFrame(s);
  const pts = s.points;
  const src = { elementId: s.id, role: 'značka řezu' };
  const line = (points: readonly Vec2[], stroke: Stroke | undefined, source = src): Primitive[] =>
    stroke ? [{ kind: 'line', points, closed: false, stroke, source }] : [];
  const out = ends ? [] : line(pts, gx.item('section.markLine')?.stroke);
  const thick = gx.item('section.markEnd')?.stroke;
  for (const p of tickLines(pts, sizeOf(gx, 'section.markEnd') * scale)) out.push(...line(p, thick));
  const [thin, letter] = [gx.item('section.markArrow')?.stroke, gx.item('section.markLetter')?.stroke];
  if (!thin && !letter) return out;
  // Bez šipky stojí písmeno u konce čáry.
  const arrowMm = thin ? sizeOf(gx, 'section.markArrow') : 0;
  const letterMm = letter ? sizeOf(gx, 'section.markLetter') : 0;
  const size = { arrow: arrowMm * scale, letter: letterMm * scale };
  for (const [end, dir] of markEnds(pts)) {
    // Překryv s jinou značkou: ozdoba konce se posune po přímce řezu ven a k řezu ji vede odkazová čára.
    const p = placeEnd(end, dir, look, size, s.mark, taken);
    if (dist(p, end) > 1e-6) out.push(...line([end, p], thin, { ...src, role: 'odkaz značky řezu' }));
    if (thin) out.push(...arrow(p, look, size.arrow, thin));
    if (letter)
      out.push({
        kind: 'text',
        at: add(p, mul(look, size.arrow + size.letter * LETTER_AT)),
        text: s.mark,
        heightMm: letterMm,
        angle: 0,
        bold: true,
        color: letter.color,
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
      return drawSectionMark(s, g, view.scale, taken);
    }),
  );
}
