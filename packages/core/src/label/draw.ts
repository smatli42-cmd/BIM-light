// Kresba popisky prvku jako primitiva: podklad, obrys, polička a dělicí čáry, odkazová čára se zakončením, texty.
// Pero, typ čáry a barvu dá funkce grafiky (základy 11, 32), velikosti typ popisky v mm na papíře (základ 29).
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { TextSettings } from '../style/text-settings.ts';
import { MASK_COLOR, SYMBOL_MASK_ROLE } from '../symbol/types.ts';
import type { LabelLayout } from './layout.ts';
import type { LabelType } from './types.ts';

/** Kresba zakončení čáry (tečka, šipka) – společná s popiskou 2D kresby. */
export type LeaderMarks = (end: 'dot' | 'arrow', tip: Vec2, toward: Vec2) => Vec2[];

export interface LabelInk {
  readonly stroke: Stroke;
  readonly source: Primitive['source'];
  readonly text: TextSettings;
  readonly marks: LeaderMarks;
}

const line = (points: readonly Vec2[], ink: LabelInk, role: string, closed = false): Primitive => ({
  kind: 'line',
  points: [...points],
  closed,
  stroke: ink.stroke,
  source: { ...ink.source, role },
});

const fill = (polygon: readonly Vec2[], color: string, ink: LabelInk, role: string): Primitive => ({
  kind: 'fill',
  polygon: [...polygon],
  color,
  transparency: 0,
  source: { ...ink.source, role },
});

/** Podklad: maska zakryje kresbu pod popiskou (dvířka, police), vlastní barva se kreslí na ni. */
function backing(t: LabelType, l: LabelLayout, ink: LabelInk): Primitive[] {
  const area = l.outline ?? l.areas[0];
  if (t.shape.fill === null || !area) return [];
  const mask = fill(area, MASK_COLOR, ink, SYMBOL_MASK_ROLE);
  return t.shape.fill === 'paper' ? [mask] : [mask, fill(area, t.shape.fill, ink, 'výplň popisky')];
}

function leaderPrims(l: LabelLayout, ink: LabelInk): Primitive[] {
  if (!l.leader) return [];
  const { points, end } = l.leader;
  const out = [line(points, ink, 'odkazová čára')];
  const [tip, before] = [points[points.length - 1], points[points.length - 2]];
  if (end === 'none' || !tip || !before) return out;
  const role = end === 'arrow' ? 'šipka popisky' : 'tečka popisky';
  return [...out, fill(ink.marks(end, tip, before), ink.stroke.color, ink, role)];
}

export function drawLabel(t: LabelType, l: LabelLayout, ink: LabelInk): Primitive[] {
  const font = t.text.font ?? ink.text.fontFamily;
  return [
    ...backing(t, l, ink),
    ...(l.outline ? [line(l.outline, ink, 'kolečko popisky', true)] : []),
    ...l.rules.map((r) => line(r, ink, 'čára popisky')),
    ...leaderPrims(l, ink),
    ...l.texts.map((x): Primitive => ({
      kind: 'text',
      at: x.at,
      text: x.text,
      heightMm: x.height,
      angle: x.angle,
      align: x.align,
      color: t.text.color ?? ink.stroke.color,
      ...(font && { font }),
      ...(x.bold && { bold: true }),
      ...(t.text.italic && { italic: true }),
      source: { ...ink.source, role: 'text' },
    })),
  ];
}
