// Kresba kóty podle ČSN: kótovací čára se šikmými čárkami, odkazové čáry, číslo nad čarou.
// Pero, barva a typ čáry přicházejí z funkce grafiky (základ 11); velikosti z papíru (základ 29).
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import { add, mul, norm, rotate, sub, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { PaperSizes, ResolvedEffect } from '../style/types.ts';
import { dimensionText } from './format.ts';
import { layoutDimension } from './layout.ts';
import { measureDimension } from './measure.ts';
import { openingDimBelow, openingDimOptions, type OpeningDimOptions } from './opening-text.ts';
import type { Dimension } from './types.ts';

function tick(at: Vec2, dir: Vec2, half: number): Vec2[] {
  const d = rotate(dir, { x: 0, y: 0 }, Math.PI / 4);
  return [sub(at, mul(d, half)), add(at, mul(d, half))];
}

export function drawDimension(
  model: Model,
  d: Dimension,
  scale: number,
  paper: PaperSizes,
  g: ResolvedEffect,
  opts: OpeningDimOptions = openingDimOptions(undefined),
): Primitive[] {
  if (!g.visible) return [];
  const lay = layoutDimension(model, d, scale, paper);
  if (!lay) return [];
  const stroke: Stroke = { pen: g.projectionPen, color: g.lineColor, lineType: 'solid' };
  const src = (role: string) => ({ dimensionId: d.id, role });
  const line = (points: readonly Vec2[], role: string): Primitive => ({
    kind: 'line',
    points,
    closed: false,
    stroke,
    source: src(role),
  });
  const out: Primitive[] = [line(lay.line, 'kótovací čára')];
  for (const e of lay.extensions) out.push(line(e, 'odkazová čára'));
  for (const t of lay.ticks)
    out.push(line(tick(t.at, t.dir, (paper.dimensionTick / 2) * scale), 'značka kóty'));
  const value = measureDimension(model, d);
  const text = (at: Vec2, t: string, role: string): Primitive => ({
    kind: 'text',
    at,
    text: t,
    heightMm: paper.dimensionText,
    angle: lay.textAngle,
    color: g.lineColor,
    source: src(role),
  });
  out.push(text(lay.textAt, dimensionText(d, value), 'číslo kóty'));
  // Kóta otvoru (ČSN 01 3420): pod čarou výška otvoru, pak parapet a průchod dveří – řádek pod řádkem.
  const below = lay.belowAt ? openingDimBelow(model, d, value, opts) : [];
  if (below.length && lay.belowAt) {
    const down = norm(sub(lay.belowAt, lay.textAt));
    const step = paper.dimensionText * LINE * scale;
    below.forEach((t, i) => out.push(text(add(lay.belowAt as Vec2, mul(down, i * step)), t, 'výška otvoru')));
  }
  return out;
}

/** Řádkování textů pod kótovací čarou (× výška písma). */
const LINE = 1.4;
