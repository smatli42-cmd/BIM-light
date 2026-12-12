// Kresba kóty podle ČSN: kótovací čára se zakončením, odkazové čáry, číslo nad čarou. Barva a pero z funkce
// grafiky (základ 11), zakončení, pera, velikosti a formát z nastavení kót stylu (základy 29, 32).
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import { add, mul, norm, sub, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { DimensionSettings } from '../style/dimension-settings.ts';
import type { ResolvedEffect } from '../style/types.ts';
import { dimensionText } from './format.ts';
import { layoutDimension } from './layout.ts';
import { drawMarker } from './marker.ts';
import { measureDimension } from './measure.ts';
import { ALL_OPENING_DIMS, openingDimBelow, type OpeningDimOptions } from './opening-text.ts';
import type { Dimension } from './types.ts';

/** Pera kóty: z nastavení stylu, null = pero kót z funkce grafiky (patra přepisů platí dál). */
function strokes(g: ResolvedEffect, s: DimensionSettings) {
  const st = (pen: number | null, lineType = s.lineType ?? 'solid'): Stroke => ({
    pen: pen ?? g.projectionPen,
    color: s.color ?? g.lineColor,
    lineType,
  });
  const line = st(s.linePen);
  return {
    line,
    ext: s.extensionPen === null ? line : st(s.extensionPen),
    // Zakončení vždy plnou čarou (čárkovaná šikmá čárka by nebyla vidět).
    mark: st(s.markerPen ?? s.linePen, 'solid'),
  };
}

export function drawDimension(
  model: Model,
  d: Dimension,
  scale: number,
  set: DimensionSettings,
  g: ResolvedEffect,
  opts: OpeningDimOptions = ALL_OPENING_DIMS,
): Primitive[] {
  if (!g.visible) return [];
  const lay = layoutDimension(model, d, scale, set);
  if (!lay) return [];
  const pens = strokes(g, set);
  const src = (role: string) => ({ dimensionId: d.id, role });
  const line = (points: readonly Vec2[], role: string, stroke: Stroke): Primitive => ({
    kind: 'line',
    points,
    closed: false,
    stroke,
    source: src(role),
  });
  const out: Primitive[] = [line(lay.line, 'kótovací čára', pens.line)];
  for (const e of lay.extensions) out.push(line(e, 'odkazová čára', pens.ext));
  const mid = lay.line[Math.floor(lay.line.length / 2)] ?? lay.textAt;
  const mids = lay.line.length === 2 ? mul(add(lay.line[0] as Vec2, lay.line[1] as Vec2), 0.5) : mid;
  for (const t of lay.ticks)
    out.push(
      ...drawMarker(set.marker, { ...t, mid: mids }, set.markerSize * scale, pens.mark, src('značka kóty')),
    );
  const value = measureDimension(model, d);
  const text = (at: Vec2, t: string, role: string): Primitive => ({
    kind: 'text',
    at,
    text: t,
    heightMm: set.textHeight,
    angle: lay.textAngle,
    ...(set.textBold ? { bold: true } : {}),
    ...(set.fontFamily ? { font: set.fontFamily } : {}),
    color: set.color ?? g.lineColor,
    source: src(role),
  });
  out.push(text(lay.textAt, dimensionText(d, value, set), 'číslo kóty'));
  // Kóta otvoru (ČSN 01 3420): pod čarou výška otvoru a v závorce parapet.
  const below = lay.belowAt ? openingDimBelow(model, d, value, opts, set) : [];
  if (below.length && lay.belowAt) {
    const down = norm(sub(lay.belowAt, lay.textAt));
    const step = set.textHeight * LINE * scale;
    below.forEach((t, i) => out.push(text(add(lay.belowAt as Vec2, mul(down, i * step)), t, 'výška otvoru')));
  }
  return out;
}

/** Řádkování textů pod kótovací čarou (× výška písma). */
const LINE = 1.4;
