// Kresba kóty 2D (ED4): čáry perem, typem a barvou položky z funkce grafiky (základy 11, 32), šipky a šikmé
// čárky ve velikosti zakončení nastavení kót (ISO 129-1: šipka 15°, čárka 45°), číslo výškou písma kót stylu (základ 29:
// měřítko mění jen tloušťky – velikost na papíře je stálá). Navázaná kóta měří živě (dim2d-live.ts).
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import { add, mul, tessellate, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { dimensionDefaults } from '../style/dimension-settings.ts';
import type { ResolvedEffect } from '../style/types.ts';
import { dimLayout, dimText, dimValue } from './dim2d.ts';
import { liveDimPoints } from './dim2d-live.ts';
import { DIM_TEXT_OVERRIDDEN } from './dim-text.ts';
import { textWidth } from './text.ts';
import type { DraftItem, DraftShape } from './types.ts';

// Tvar šipky (poměr šířky k délce, ISO 129-1 15°); velikost = „Velikost zakončení“ nastavení kót.
const ARROW_HALF = 0.136;

type DimShape = Extract<DraftShape, { kind: 'dim' }>;

/** Šipka hrotem v `tip` ve směru `dir` (míří do hrotu). */
function arrowAt(tip: Vec2, dir: Vec2, k: number): Vec2[] {
  const back = add(tip, mul(dir, -k));
  const n = { x: -dir.y * ARROW_HALF * k, y: dir.x * ARROW_HALF * k };
  return [tip, add(back, n), add(back, mul(n, -1))];
}

/** Šikmá čárka 45° přes bod (ČSN 01 3130, architektonické kóty). */
function tickAt(p: Vec2, dir: Vec2, k: number): Vec2[] {
  const d = { x: (dir.x - dir.y) * Math.SQRT1_2, y: (dir.x + dir.y) * Math.SQRT1_2 };
  return [add(p, mul(d, -k / 2)), add(p, mul(d, k / 2))];
}

/** Obdélník čísla kóty na výkrese (výběr klikem); null = kóta se nekreslí. */
export function dimNumberBox(s: DimShape, h: number, scale: number): Vec2[] | null {
  const lay = dimLayout(s.dim, s.points, scale);
  if (!lay) return null;
  const w = textWidth(dimText(s.dim, dimValue(s.dim, s.points), s.text), h, scale) / 2;
  const [dx, dy] = [Math.cos(lay.textAngle), Math.sin(lay.textAngle)];
  const at = (x: number, y: number) => add(lay.textAt, { x: x * dx - y * dy, y: x * dy + y * dx });
  const [y0, y1] = [0.4 * h * scale, 1.4 * h * scale];
  return [at(-w, y0), at(w, y0), at(w, y1), at(-w, y1)];
}

/** Primitiva kóty 2D; `scale` = měřítko pohledu (papír 1). */
export function drawDraftDim(
  model: Model,
  d: DraftItem,
  s: DimShape,
  g: ResolvedEffect,
  scale: number,
): Primitive[] {
  const pts = liveDimPoints(model, d, s);
  const lay = dimLayout(s.dim, pts, scale);
  if (!lay) return [];
  const source = { elementId: d.id, role: 'kóta 2D' };
  const stroke: Stroke = { pen: g.projectionPen, color: g.lineColor, lineType: g.lineType };
  const out: Primitive[] = lay.lines.map((l) => ({
    kind: 'line',
    points: tessellate(l),
    closed: false,
    stroke,
    source,
  }));
  const set = dimensionDefaults(model.display.paperSizes);
  const mark = set.markerSize * scale;
  for (const e of lay.ends) {
    if (lay.arrows)
      out.push({
        kind: 'fill',
        polygon: arrowAt(e.at, e.dir, mark),
        color: g.lineColor,
        transparency: 0,
        source,
      });
    else out.push({ kind: 'line', points: tickAt(e.at, e.dir, mark), closed: false, stroke, source });
  }
  const h = set.textHeight;
  const up = { x: -Math.sin(lay.textAngle), y: Math.cos(lay.textAngle) };
  out.push({
    kind: 'text',
    at: add(lay.textAt, mul(up, 0.9 * h * scale)),
    text: dimText(s.dim, dimValue(s.dim, pts), s.text),
    heightMm: h,
    angle: lay.textAngle,
    align: 'center',
    color: g.lineColor,
    source: { ...source, role: s.text ? DIM_TEXT_OVERRIDDEN : 'číslo kóty' },
  });
  return out;
}
