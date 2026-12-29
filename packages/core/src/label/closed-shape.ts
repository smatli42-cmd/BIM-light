// Popiska s obrysem (docs/navrh-editor-popisek.md 3.2, maketa list S1): kolečko, ovál, elipsa a rámeček podle
// řádků uvnitř, řádky pod tvarem a vedle něj. Souřadnice v mm na papíře kolem středu popisky, osa y nahoru.
import type { Vec2 } from '../geometry/index.ts';
import type { LabelLine } from './compose.ts';
import { box, dividerY, K, shifted, stack, type PaperShape, type PlacedLine, type Stack } from './stack.ts';
import { composedWidth } from './text-width.ts';
import { labelTextHeight, type LabelType } from './types.ts';

/** Nejmenší mezera mezi textem a obrysem a mezera před řádky vedle tvaru (mm na papíře). */
export const LABEL_GAPS = { pad: 0.5, beside: 1, besideSpacing: 1.6 } as const;
/**
 * O kolik se kolečko smí kvůli textu zvětšit, než se protáhne do oválu: A04.1 zůstane kolečkem (náhled „Popiska
 * nábytku v kolečku“), A05.12 je ovál (maketa S1).
 */
const GROW = 1.35;
const ROUND_SIDES = 32;

/** Kolečko, ovál (`half` = půlka rovné části) nebo elipsa. */
const round = (rx: number, ry: number, half = 0): Vec2[] =>
  Array.from({ length: ROUND_SIDES }, (_, i) => {
    const a = (2 * Math.PI * i) / ROUND_SIDES;
    const side = Math.abs(Math.cos(a)) < 1e-9 ? 0 : Math.sign(Math.cos(a));
    return { x: rx * Math.cos(a) + side * half, y: ry * Math.sin(a) };
  });

interface Closed {
  readonly inner: Stack;
  readonly outline: readonly Vec2[];
  readonly radius: number | null;
  readonly halfWidth: number;
  readonly halfHeight: number;
  /** Půlka vodorovné tětivy ve výšce y (dělicí čára). */
  readonly chord: (y: number) => number;
}

const reach = (l: PlacedLine) => Math.abs(l.y) + l.height / 2;

function circleOf(r: number, inner: Stack, half = 0): Closed {
  return {
    inner,
    outline: round(r, r, half),
    radius: half ? null : r,
    halfWidth: r + half,
    halfHeight: r,
    chord: (y) => half + Math.sqrt(Math.max(0, r * r - y * y)),
  };
}

function circle(t: LabelType, rows: readonly LabelLine[]): Closed {
  const inner = stack(rows);
  const { pad } = LABEL_GAPS;
  const r = t.size.mm / 2;
  const text = Math.max(0, ...inner.lines.map((l) => Math.hypot(l.width / 2, reach(l))));
  if (text + pad <= r) return circleOf(r, inner);
  if (t.shape.long === 'shrink') return circleOf(r, stack(rows, (r - pad) / text));
  if (text + pad <= r * GROW) return circleOf(text + pad, inner);
  const high = Math.max(r, inner.height / 2 + pad);
  const room = (l: PlacedLine) => Math.sqrt(Math.max(0, (high - pad) ** 2 - reach(l) ** 2));
  return circleOf(high, inner, Math.max(0, ...inner.lines.map((l) => l.width / 2 - room(l))));
}

function ellipse(t: LabelType, rows: readonly LabelLine[]): Closed {
  const inner = stack(rows);
  const b = Math.max(t.size.mm / 2, inner.height / 2 / 0.8);
  const need = inner.lines.map(
    (l) => (l.width / 2 + LABEL_GAPS.pad) / Math.sqrt(Math.max(0.05, 1 - (reach(l) / b) ** 2)),
  );
  const a = Math.max(b * 1.55, ...need);
  const chord = (y: number) => a * Math.sqrt(Math.max(0, 1 - (y / b) ** 2));
  return { inner, outline: round(a, b), radius: null, halfWidth: a, halfHeight: b, chord };
}

/** Zaoblení rámečku štítku předmětu: díl jeho výšky (maketa 20 z 92). */
const TAG_ROUND = 0.22;
const CORNER_SIDES = 4;

/** Obdélník kolem středu se zaoblenými rohy. */
const rounded = (w: number, h: number, r: number): Vec2[] =>
  [
    [w - r, h - r],
    [r - w, h - r],
    [r - w, r - h],
    [w - r, r - h],
  ].flatMap(([x = 0, y = 0], q) =>
    Array.from({ length: CORNER_SIDES + 1 }, (_, i) => {
      const a = ((q + i / CORNER_SIDES) * Math.PI) / 2;
      return { x: x + r * Math.cos(a), y: y + r * Math.sin(a) };
    }),
  );

function rect(t: LabelType, rows: readonly LabelLine[]): Closed {
  const inner = stack(rows);
  const halfHeight = (t.size.mm + Math.max(0, inner.height - (rows[0]?.height ?? 0))) / 2;
  const halfWidth = inner.width / 2 + labelTextHeight(t);
  const outline =
    t.target === 'fixture'
      ? rounded(halfWidth, halfHeight, t.size.mm * TAG_ROUND)
      : box(-halfWidth, -halfHeight, halfWidth, halfHeight);
  return { inner, outline, radius: null, halfWidth, halfHeight, chord: () => halfWidth };
}

const SHAPE = { circle, ellipse, rect } as const;

const lineBox = (lines: readonly PlacedLine[], x0: number, x1: number): Vec2[] => {
  const [first, last] = [lines[0] as PlacedLine, lines[lines.length - 1] as PlacedLine];
  return box(x0, last.y - last.height / 2, x1, first.y + first.height / 2);
};

function belowLines(t: LabelType, rows: readonly LabelLine[], bottom: number): PlacedLine[] {
  const s = stack(rows);
  return shifted(s.lines, bottom - K.below * labelTextHeight(t) - s.height / 2);
}

function besideLines(rows: readonly LabelLine[], half: number, left: boolean): PlacedLine[] {
  const step = Math.max(0, ...rows.map((r) => r.height)) * LABEL_GAPS.besideSpacing;
  return rows.map((line, i) => ({
    line,
    x: (left ? -1 : 1) * (half + LABEL_GAPS.beside),
    y: ((rows.length - 1) / 2 - i) * step,
    height: line.height,
    width: composedWidth(line.text, line.height),
    align: left ? 'right' : 'left',
  }));
}

export function closedShape(t: LabelType, lines: readonly LabelLine[], left: boolean): PaperShape {
  const kind = t.shape.kind as keyof typeof SHAPE;
  const at = (place: LabelLine['place']) => lines.filter((l) => l.place === place);
  const c = SHAPE[kind](t, at('in'));
  const below = belowLines(t, at('below'), -c.halfHeight);
  const lastBelow = below[below.length - 1];
  // Střed celé popisky (tvar i řádky pod ním) leží v jejím bodě; řádky vedle s ní nehýbou.
  const up = lastBelow ? (-c.halfHeight - (lastBelow.y - lastBelow.height / 2)) / 2 : 0;
  const beside = besideLines(at('beside'), c.halfWidth, left);
  const [b, s] = [shifted(below, up), shifted(beside, up)];
  const halfB = Math.max(0, ...b.map((l) => l.width)) / 2;
  const w = Math.max(0, ...s.map((l) => l.width));
  const x = s[0]?.x ?? 0;
  const y = dividerY(c.inner.lines, t.lineAfter);
  const outline = c.outline.map((p) => ({ x: p.x, y: p.y + up }));
  return {
    center: { x: 0, y: up },
    radius: c.radius,
    outline,
    shelf: null,
    dividers:
      y === null
        ? []
        : [
            [
              { x: -c.chord(y), y: y + up },
              { x: c.chord(y), y: y + up },
            ],
          ],
    lines: [...shifted(c.inner.lines, up), ...s, ...b],
    areas: [
      outline,
      ...(s.length ? [lineBox(s, left ? x - w : x, left ? x : x + w)] : []),
      ...(b.length ? [lineBox(b, -halfB, halfB)] : []),
    ],
  };
}
