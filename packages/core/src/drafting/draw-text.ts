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
import { MASK_COLOR, SYMBOL_MASK_ROLE } from '../symbol/types.ts';
import { labelLayout } from './text.ts';
import { isTagShape, furnitureTagLayout, tagRing, type TagShape } from '../furniture/tag.ts';
import type { DraftItem, DraftShape } from './types.ts';

/** Poloměr tečky na hrotu popisky (mm na papíře; ČSN: ukazovací čára končí na ploše tečkou). */
const DOT = 0.6;
/** Délka a půlšířka šipky na hrotu popisky (mm na papíře, ISO 129-1: šipka 15°, délka 2,5). */
const ARROW = { length: 2.5, half: 0.6 } as const;

const dot = (c: Vec2, r: number): Vec2[] =>
  Array.from({ length: 12 }, (_, i) => ({
    x: c.x + r * Math.cos((i * Math.PI) / 6),
    y: c.y + r * Math.sin((i * Math.PI) / 6),
  }));

/** Plná šipka hrotem v `tip`, osa směrem k `toward`. */
function arrow(tip: Vec2, toward: Vec2, scale: number): Vec2[] {
  const dx = toward.x - tip.x;
  const dy = toward.y - tip.y;
  const l = Math.hypot(dx, dy) || 1;
  const [ux, uy] = [dx / l, dy / l];
  const [bx, by] = [tip.x + ux * ARROW.length * scale, tip.y + uy * ARROW.length * scale];
  const h = ARROW.half * scale;
  return [tip, { x: bx - uy * h, y: by + ux * h }, { x: bx + uy * h, y: by - ux * h }];
}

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
function marker(s: Extract<DraftShape, { kind: 'label' }>, color: string, scale: number, d: DraftItem) {
  const m = s.marker ?? 'dot';
  if (m === 'none') return [];
  const polygon = m === 'arrow' ? arrow(s.tip, s.elbow, scale) : dot(s.tip, DOT * scale);
  const role = m === 'arrow' ? 'šipka popisky' : 'tečka popisky';
  return [{ kind: 'fill', polygon, color, transparency: 0, source: { elementId: d.id, role } } as Primitive];
}

type TextAt = (at: Vec2, align: 'left' | 'center' | 'right', text?: string) => Primitive;

/** Popiska nábytku: kolečko s označením, další údaje vedle a odkazová čára, je-li kolečko mimo kus. */
function drawTag(s: TagShape, scale: number, stroke: Stroke, source: Primitive['source'], text: TextAt) {
  const l = furnitureTagLayout(s, scale);
  const ring = tagRing(l);
  // Kolečko leží na kusu: maska pod ním zakryje úhlopříčky dvířek a police, ať jde označení přečíst.
  const mask = { ...source, role: SYMBOL_MASK_ROLE };
  const out: Primitive[] = [
    { kind: 'fill', polygon: ring, color: MASK_COLOR, transparency: 0, source: mask },
    { kind: 'line', points: ring, closed: true, stroke, source: { ...source, role: 'kolečko popisky' } },
  ];
  if (l.leader)
    out.push({
      kind: 'line',
      points: [...l.leader],
      closed: false,
      stroke,
      source: { ...source, role: 'odkazová čára' },
    });
  return [...out, text(l.center, 'center', l.mark), ...l.rows.map((r) => text(r.at, l.align, r.text))];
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
  const font = s.font ?? ts.fontFamily;
  const color = (s.kind === 'label' && s.textColor) || g.lineColor;
  const text: TextAt = (at, align, content = s.text) => ({
    kind: 'text',
    at,
    text: content,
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
  if (isTagShape(s)) return drawTag(s, scale, stroke, source, text);
  const l = labelLayout(s, scale);
  return [
    { kind: 'line', points: [s.tip, s.elbow, l.shelf[1]], closed: false, stroke, source },
    ...marker(s, g.lineColor, scale, d),
    text(l.textAt, 'center'),
  ];
}
