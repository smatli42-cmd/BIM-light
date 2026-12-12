// Kresba textu a popisky 2D kresby (STAV-interier 2, 3): barva a pero z grafiky položky (kategorie Kresba 2D,
// základ 11), písmo výkresu stylu (withDrawingFont), výška v mm na papíře (základ 29).
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { ResolvedEffect } from '../style/types.ts';
import { labelLayout } from './text.ts';
import type { DraftItem, DraftShape } from './types.ts';

/** Poloměr tečky na hrotu popisky (mm na papíře; ČSN: ukazovací čára končí na ploše tečkou). */
const DOT = 0.6;

const dot = (c: Vec2, r: number): Vec2[] =>
  Array.from({ length: 12 }, (_, i) => ({
    x: c.x + r * Math.cos((i * Math.PI) / 6),
    y: c.y + r * Math.sin((i * Math.PI) / 6),
  }));

export function drawDraftText(
  d: DraftItem,
  s: Extract<DraftShape, { kind: 'text' | 'label' }>,
  g: ResolvedEffect,
  scale: number,
): Primitive[] {
  const source = { elementId: d.id, role: 'kresba 2D' };
  const stroke: Stroke = { pen: g.projectionPen, color: g.lineColor, lineType: g.lineType };
  const text = (at: Vec2, align: 'left' | 'center'): Primitive => ({
    kind: 'text',
    at,
    text: s.text,
    heightMm: s.height,
    angle: 0,
    align,
    color: g.lineColor,
    source: { ...source, role: 'text' },
  });
  if (s.kind === 'text') return [text(s.at, 'left')];
  const l = labelLayout(s, scale);
  return [
    { kind: 'line', points: [s.tip, s.elbow, l.shelf[1]], closed: false, stroke, source },
    {
      kind: 'fill',
      polygon: dot(s.tip, DOT * scale),
      color: g.lineColor,
      transparency: 0,
      source: { ...source, role: 'tečka popisky' },
    },
    text(l.textAt, 'center'),
  ];
}
