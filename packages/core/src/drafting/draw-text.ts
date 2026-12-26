// Kresba textu a popisky 2D kresby (STAV-interier 2, 3): barva a pero z položky nebo z grafiky (kategorie
// Kresba 2D, základ 11), výška v mm na papíře (základ 29). Písmo: vlastní písmo textu, jinak písmo textů stylu,
// jinak písmo výkresu stylu (withDrawingFont); tučně, kurzíva, zarovnání, barva textu a zakončení popisky
// (připomínka uživatele 2026-12-12).
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import { textWidth } from '../drawing/text-width.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { TextSettings } from '../style/text-settings.ts';
import { TEXT_DEFAULTS } from '../style/text-settings.ts';
import type { ResolvedEffect } from '../style/types.ts';
import { labelLayout } from './text.ts';
import { furnitureTagLayout, isTagShape, tagContent } from '../furniture/tag.ts';
import { drawLabel } from '../label/draw.ts';
import { leaderMarks } from '../label/marks.ts';
import type { DraftItem, DraftShape } from './types.ts';

type TextShape = Extract<DraftShape, { kind: 'text' | 'label' }>;

/** Rezerva šířky pro širší písmo (jiný systém) proti odhadu jádra – jako texty razítka. */
const WIDE_FONT = 1.25;

/** Výška textu zmenšená, aby se vešel do šířky pole `fit` (razítko, výkresy V3); bez pole beze změny. */
export function fittedHeight(text: string, h: number, fit: number | undefined): number {
  if (!fit || fit <= 0) return h;
  const w = textWidth(text, h) * WIDE_FONT;
  return w > fit ? (h * fit) / w : h;
}

/** Zakončení popisky na hrotu (výplň v barvě čáry). */
function marker(
  s: Extract<DraftShape, { kind: 'label' }>,
  tip: Vec2,
  color: string,
  scale: number,
  d: DraftItem,
) {
  const m = s.marker ?? 'dot';
  if (m === 'none') return [];
  const polygon = leaderMarks(scale)(m, tip, s.elbow);
  const role = m === 'arrow' ? 'šipka popisky' : 'tečka popisky';
  return [{ kind: 'fill', polygon, color, transparency: 0, source: { elementId: d.id, role } } as Primitive];
}

export function drawDraftText(
  d: DraftItem,
  s: TextShape,
  g: ResolvedEffect,
  scale: number,
  ts: TextSettings = TEXT_DEFAULTS,
): Primitive[] {
  const source = { elementId: d.id, role: 'kresba 2D' };
  const stroke: Stroke = { pen: g.projectionPen, color: g.lineColor, lineType: g.lineType };
  if (isTagShape(s)) {
    const ink = { stroke, source, text: ts, marks: leaderMarks(scale) };
    return drawLabel(tagContent(s).type, furnitureTagLayout(s, scale), ink);
  }
  const font = s.font ?? ts.fontFamily;
  const color = (s.kind === 'label' && s.textColor) || g.lineColor;
  const text = (at: Vec2, align: 'left' | 'center' | 'right'): Primitive => ({
    kind: 'text',
    at,
    text: s.text,
    heightMm: s.kind === 'text' ? fittedHeight(s.text, s.height, s.fit) : s.height,
    angle: 0,
    align,
    color,
    ...(font && { font }),
    ...(s.bold && { bold: true }),
    ...(s.italic && { italic: true }),
    source: { ...source, role: 'text' },
  });
  if (s.kind === 'text') return [text(s.at, s.align ?? 'left')];
  const l = labelLayout(s, scale);
  return [
    { kind: 'line', points: [s.tip, s.elbow, l.shelf[1]], closed: false, stroke, source },
    ...marker(s, s.tip, g.lineColor, scale, d),
    ...(s.tips ?? []).flatMap((tip): Primitive[] => [
      { kind: 'line', points: [tip, s.elbow], closed: false, stroke, source },
      ...marker(s, tip, g.lineColor, scale, d),
    ]),
    text(l.textAt, 'center'),
  ];
}
