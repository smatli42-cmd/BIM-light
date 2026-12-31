// Kresba kóty podle ČSN: kótovací čára se zakončením, odkazové čáry, číslo nad čarou. Čáry, barvy, velikosti
// a formát z položek kresby `dimension.*` (look.ts, základy 11, 29, 32).
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import { add, mul, norm, sub, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { dimensionText } from './format.ts';
import { layoutDimension, type DimensionLayout } from './layout.ts';
import type { DimensionLook } from './look.ts';
import { drawMarker } from './marker.ts';
import { measureDimension } from './measure.ts';
import { ALL_OPENING_DIMS, openingDimBelow, type OpeningDimOptions } from './opening-text.ts';
import type { ShownDims } from './row.ts';
import type { Dimension } from './types.ts';
import { NUMBER_LEADER } from '../section-dim/draw.ts';

export function drawDimension(
  model: Model,
  d: Dimension,
  scale: number,
  look: DimensionLook,
  opts: OpeningDimOptions = ALL_OPENING_DIMS,
  shown?: ShownDims,
): Primitive[] {
  if (!look.visible) return [];
  const { set } = look;
  const lay = layoutDimension(model, d, scale, set, shown);
  if (!lay) return [];
  const value = measureDimension(model, d);
  const below = lay.belowAt ? openingDimBelow(model, d, value, opts, set) : [];
  return paintDimensionLayout(d.id, lay, dimensionText(d, value, set), look, scale, below);
}

/** Kresba rozložené kóty: čáry, značky, číslo a řádky `below` pod čarou. */
export function paintDimensionLayout(
  id: string,
  lay: DimensionLayout,
  number: string,
  look: DimensionLook,
  scale: number,
  below: readonly string[] = [],
): Primitive[] {
  const { set } = look;
  const src = (role: string) => ({ dimensionId: id, role });
  const line = (points: readonly Vec2[], role: string, stroke: Stroke | null): Primitive[] =>
    stroke ? [{ kind: 'line', points, closed: false, stroke, source: src(role) }] : [];
  const out = line(lay.line, 'kótovací čára', look.line);
  for (const e of lay.extensions) out.push(...line(e, 'odkazová čára', look.extension));
  if (lay.moved?.leader) out.push(...line(lay.moved.leader, NUMBER_LEADER, look.extension));
  const mid = lay.line[Math.floor(lay.line.length / 2)] ?? lay.textAt;
  const mids = lay.line.length === 2 ? mul(add(lay.line[0] as Vec2, lay.line[1] as Vec2), 0.5) : mid;
  for (const t of look.marker ? lay.ticks : [])
    out.push(
      ...drawMarker(
        set.marker,
        { ...t, mid: mids },
        set.markerSize * scale,
        look.marker as Stroke,
        src('značka kóty'),
      ),
    );
  if (look.text === null) return out;
  const color = look.text;
  const text = (at: Vec2, t: string, role: string): Primitive => ({
    kind: 'text',
    at,
    text: t,
    heightMm: set.textHeight,
    angle: lay.textAngle,
    ...(set.textBold ? { bold: true } : {}),
    ...(set.fontFamily ? { font: set.fontFamily } : {}),
    color,
    source: src(role),
  });
  out.push(text(lay.textAt, number, 'číslo kóty'));
  // Kóta otvoru (ČSN 01 3420): pod čarou výška otvoru a v závorce parapet.
  const at = lay.belowAt;
  if (at)
    below.forEach((t, i) => out.push(text(lineBelow(lay, at, i, set.textHeight * scale), t, 'výška otvoru')));
  return out;
}

/** Řádkování textů pod kótovací čarou (× výška písma). */
const LINE = 1.4;

/** Místo `i`-tého řádku pod kótovací čarou; `at` = první řádek, `high` = výška písma v mm modelu. */
function lineBelow(lay: DimensionLayout, at: Vec2, i: number, high: number): Vec2 {
  return add(at, mul(norm(sub(at, lay.textAt)), i * LINE * high));
}
