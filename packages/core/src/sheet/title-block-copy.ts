// Kresba vestavěného razítka jako 2D kresba (návrh výkresových listů 3.6: *Duplikovat* je nejrychlejší cesta
// k vlastnímu razítku). Tabulka buněk → obrys, dělicí čáry, popisy a texty s poli `{klíč}` se šířkou pole
// (delší hodnota se zmenší jako ve vestavěném razítku). Pera a výšky písma z grafiky listu (look.ts).
import type { DraftShape } from '../drafting/types.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { SheetGraphics } from './look.ts';
import { anchorAboveLine, anchorBelowLine, TEXT_PAD } from './text-place.ts';
import { blockHeight, cellHeight, cellValueWidth, rowTop, type CellBlock } from './title-block-cells.ts';

/** Tvar kresby razítka s perem (čáry) – texty pero nepotřebují. */
export interface BlockShape {
  readonly shape: DraftShape;
  readonly pen: number;
}

/** 2D kresba razítka z tabulky buněk (mm od levého dolního rohu razítka). */
export function cellBlockShapes(b: CellBlock, g: SheetGraphics): BlockShape[] {
  const h = blockHeight(b);
  const at = (x: number, y: number): Vec2 => ({ x, y: h - y });
  const line = (a: Vec2, c: Vec2): BlockShape => ({ shape: { kind: 'line', a, b: c }, pen: g.gridPen });
  const text = (p: Vec2, t: string, height: number, extra: { bold?: boolean; fit?: number } = {}) => ({
    shape: { kind: 'text', at: p, text: t, height, align: 'left', ...extra } as DraftShape,
    pen: g.gridPen,
  });
  const corners = [at(0, 0), at(b.width, 0), at(b.width, h), at(0, h)];
  const out: BlockShape[] = [
    {
      shape: { kind: 'polyline', path: { points: corners, bulges: [0, 0, 0, 0], closed: true } },
      pen: g.blockPen,
    },
  ];
  for (let row = 1; row < b.rows.length; row++) {
    const y = rowTop(b, row);
    const span = b.cells.find((c) => (c.rows ?? 1) > 1 && c.row < row && c.row + (c.rows ?? 1) > row);
    out.push(line(at(span ? span.x + span.w : 0, y), at(b.width, y)));
  }
  for (const c of b.cells) {
    const y0 = rowTop(b, c.row);
    const ch = cellHeight(b, c);
    if (c.x > 0) out.push(line(at(c.x, y0), at(c.x, y0 + ch)));
    const lh = g.labelHeight;
    if (c.label) out.push(text(at(c.x + 1, y0 - anchorBelowLine(0, lh)), c.label, lh));
    if (!c.field) continue;
    const size = c.big ? g.bigHeight : g.valueHeight;
    const fit = cellValueWidth(b, c, TEXT_PAD, true);
    const base = at(c.x + 1.5, y0 + ch - anchorAboveLine(0, size));
    out.push(text(base, `{${c.field}}`, size, { fit, ...(c.big ? { bold: true } : {}) }));
  }
  return out;
}
