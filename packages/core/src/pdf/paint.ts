// Kresba z jádra na stránku PDF: stejná primitiva a stejné pořadí jako na obrazovce (drawing/paint-order.ts), ale
// v mm papíru a se skutečnou tloušťkou čar podle tabulky per (základy 29, 32).
import type { Drawing, Primitive } from '../drawing/primitives.ts';
import { paintOrder } from '../drawing/paint-order.ts';
import type { Vec2 } from '../geometry/index.ts';
import { paintHatch } from '../hatch/paint.ts';
import { lineDashMm } from '../line-type/fit.ts';
import { penWidthMm } from '../style/pens.ts';
import type { PenTable } from '../style/types.ts';
import type { PdfPalette } from './colors.ts';
import type { Content } from './content.ts';
import { PdfHatchPen } from './hatch-pen.ts';
import type { PdfText } from './text.ts';

/** Výplň dostane okraj vlastní barvy, aby mezi sousedními plochami neprosvítal papír (na obrazovce 1 pixel). */
const SEAM_MM = 0.05;

export interface PaintTarget {
  readonly out: Content;
  readonly text: PdfText;
  readonly palette: PdfPalette;
  readonly pens: PenTable;
  /** Bod kresby → mm papíru, osa y dolů. */
  readonly at: (p: Vec2) => Vec2;
  readonly scale: number;
  /** Viditelný obdélník (mm papíru, y dolů); co je celé mimo, se nezapisuje. */
  readonly clip: { readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number };
  readonly layersOf: (p: Primitive) => readonly string[];
  /** Vloží obrázek kresby do obdélníku papíru (mm, y dolů). */
  readonly image?: (
    src: string,
    r: { readonly x: number; readonly y: number; readonly w: number; readonly h: number },
    opacity: number,
  ) => void;
}

type Of<K extends Primitive['kind']> = Extract<Primitive, { kind: K }>;

function outside(t: PaintTarget, pts: readonly Vec2[], pad: number): boolean {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const p of pts) {
    x0 = Math.min(x0, p.x);
    x1 = Math.max(x1, p.x);
    y0 = Math.min(y0, p.y);
    y1 = Math.max(y1, p.y);
  }
  const c = t.clip;
  // Neplatná souřadnice není „mimo“: zápis na ní skončí chybou a prvek se ohlásí.
  return x1 < c.x0 - pad || x0 > c.x1 + pad || y1 < c.y0 - pad || y0 > c.y1 + pad;
}

function length(pts: readonly Vec2[], closed: boolean): number {
  let sum = 0;
  for (let i = closed && pts.length > 2 ? 0 : 1; i < pts.length; i++) {
    const [a, b] = [pts[(i || pts.length) - 1] as Vec2, pts[i] as Vec2];
    sum += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return sum;
}

function line(t: PaintTarget, p: Of<'line'>): void {
  const pts = p.points.map(t.at);
  const width = penWidthMm(t.pens, p.stroke.pen, t.scale);
  if (pts.length < 2 || outside(t, pts, width)) return;
  t.out.layers(t.layersOf(p));
  t.out.stroke(t.palette.line(p.stroke.color), width, lineDashMm(p.stroke.lineType, length(pts, p.closed)));
  t.out.path(pts, p.closed);
  t.out.raw('S');
}

function area(t: PaintTarget, pts: readonly Vec2[], color: string, opacity: number): void {
  t.out.fill(color);
  if (opacity < 1) {
    t.out.alpha(opacity);
    t.out.path(pts, true);
    t.out.raw('f');
    t.out.alpha(1);
    return;
  }
  t.out.stroke(color, SEAM_MM, [], 1);
  t.out.path(pts, true);
  t.out.raw('B');
}

function hatch(t: PaintTarget, p: Of<'hatch'>): void {
  const pts = p.polygon.map(t.at);
  if (pts.length < 3 || outside(t, pts, 0)) return;
  t.out.layers(t.layersOf(p));
  if (p.fillColor) area(t, pts, t.palette.fill(p.fillColor), 1);
  t.out.save();
  t.out.path(pts, true);
  t.out.raw('W n');
  const color = p.hatch.solid ? t.palette.fill(p.lineColor) : t.palette.line(p.lineColor);
  const pen = new PdfHatchPen(t.out, pts, color, penWidthMm(t.pens, p.pen, t.scale));
  const [xs, ys] = [pts.map((q) => q.x), pts.map((q) => q.y)];
  paintHatch(pen, p.hatch, {
    x0: Math.min(...xs),
    y0: Math.min(...ys),
    x1: Math.max(...xs),
    y1: Math.max(...ys),
    origin: t.at(p.origin),
    pxPerMm: 1,
    bands: false,
  });
  if (p.curves?.length) {
    pen.beginPath();
    for (const c of p.curves)
      c.map(t.at).forEach((q, i) => (i ? pen.lineTo(q.x, q.y) : pen.moveTo(q.x, q.y)));
    pen.setLineDash([]);
    pen.stroke();
  }
  t.out.restore();
}

function text(t: PaintTarget, p: Of<'text'>): void {
  const at = t.at(p.at);
  const set = t.text.place(p, at);
  if (!set || outside(t, set.corners, 0)) return;
  t.out.layers(t.layersOf(p));
  t.text.paint(t.out, set, t.palette.line(p.color));
}

function image(t: PaintTarget, p: Of<'image'>): void {
  const pts = p.polygon.map(t.at);
  if (p.transparency >= 100 || pts.length < 3 || outside(t, pts, 0)) return;
  const [xs, ys] = [pts.map((q) => q.x), pts.map((q) => q.y)];
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  t.out.layers(t.layersOf(p));
  const r = { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
  t.image?.(p.src, r, 1 - p.transparency / 100);
}

function primitive(t: PaintTarget, p: Primitive): void {
  if (p.kind === 'line') line(t, p);
  else if (p.kind === 'text') text(t, p);
  else if (p.kind === 'hatch') hatch(t, p);
  else if (p.kind === 'image') image(t, p);
  else {
    const pts = p.polygon.map(t.at);
    if (p.transparency >= 100 || pts.length < 3 || outside(t, pts, 0)) return;
    t.out.layers(t.layersOf(p));
    area(t, pts, t.palette.fill(p.color), 1 - p.transparency / 100);
  }
}

/** Nakreslí kresbu; vrátí, kolik čar, ploch a textů nešlo zapsat (neplatná souřadnice) a v PDF chybí. */
export function paintDrawing(t: PaintTarget, d: Drawing): number {
  let failed = 0;
  for (const p of paintOrder(d.primitives)) if (!t.out.attempt(() => primitive(t, p))) failed++;
  return failed;
}
