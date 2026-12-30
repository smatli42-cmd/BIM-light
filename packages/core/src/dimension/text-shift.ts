// Posun čísla kóty po kótovací čáře (pokyn uživatele 2026-11-27; Revit „přesunout text“, ČSN: u krátké
// kóty číslo vedle, na prodloužené kótovací čáře). Jen přímá kótovací čára (lineární, délka, tětiva).
import { add, dist, dot, mul, norm, sub, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { DimensionSettings } from '../style/dimension-settings.ts';
import { dimensionText } from './format.ts';
import type { DimensionLayout } from './layout.ts';
import { measureDimension } from './measure.ts';
import { openingDimBelow } from './opening-text.ts';
import type { Dimension } from './types.ts';

/** Přibližná šířka znaku vůči výšce písma (číslice písma kót). */
const CHAR = 0.6;

/** Rozložení s posunutým číslem; kótovací čára se prodlouží, aby číslo leželo nad ní. */
export function withTextShift(
  model: Model,
  d: Dimension,
  lay: DimensionLayout,
  scale: number,
  paper: DimensionSettings,
): DimensionLayout {
  const shift = d.textShift ?? 0;
  const [a, b] = lay.line;
  if (!shift || lay.line.length !== 2 || !a || !b || dist(a, b) < 1e-6) return lay;
  const dir = norm(sub(b, a));
  const len = dist(a, b);
  const textAt = add(lay.textAt, mul(dir, shift));
  const belowAt = lay.belowAt && add(lay.belowAt, mul(dir, shift));
  const half = (textChars(model, d, paper) * paper.textHeight * CHAR * scale) / 2;
  const c = dot(sub(textAt, a), dir);
  const gap = paper.extensionGap * scale;
  const line: Vec2[] = [a, b];
  if (c - half < 0) line.unshift(add(a, mul(dir, c - half - gap)));
  if (c + half > len) line.push(add(a, mul(dir, c + half + gap)));
  return { ...lay, line, textAt, ...(belowAt ? { belowAt } : {}) };
}

/** Počet znaků nejdelšího řádku čísla (u kóty otvoru i řádek pod čarou – posouvá se celý). */
function textChars(model: Model, d: Dimension, f: DimensionSettings): number {
  const v = measureDimension(model, d);
  const below = openingDimBelow(model, d, v, { height: true, sill: true, levels: false }, f);
  return Math.max(dimensionText(d, v, f).length, ...below.map((t) => t.length));
}

/** Posun čísla, aby leželo u bodu `p` (průmět na kótovací čáru); 0 = střed. */
export function textShiftAt(lay: DimensionLayout, d: Dimension, p: Vec2): number {
  const [a, b] = [lay.line[0], lay.line.at(-1)];
  if (!a || !b || dist(a, b) < 1e-6) return 0;
  const dir = norm(sub(b, a));
  const base = sub(sub(lay.textAt, lay.moved?.along ?? { x: 0, y: 0 }), mul(dir, d.textShift ?? 0));
  return dot(sub(p, base), dir);
}
