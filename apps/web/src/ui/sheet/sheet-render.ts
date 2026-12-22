// Vykreslení výkresu (návrh výkresových listů 3.5): stůl, papír, kresby pohledů – každá ve svém měřítku
// (pera podle měřítka pohledu) a oříznutá na svůj rozsah – a nakonec rámeček, razítko a titulky v mm papíru.
// Kresba i list jsou z jádra (composeSheet); tady se jen kreslí a ukáže výběr a vodítka přichycení.
import type { ComposedSheet, Drawing, Primitive, SnapGuide, Vec2 } from '@bim-light/core';
import { Viewport } from '../../canvas/viewport.ts';
import { PAPER_BG, type Paper } from '../../render/paper.ts';
import { drawDrawing, type RenderContext } from '../../render/primitives.ts';
import type { PenTable } from '@bim-light/core';
import { paintImages } from './paper-images.ts';

/** Barvy obrazovky (ne výkresu): stůl pod papírem, výběr, vodítka přichycení, chybějící pohled. */
const SCREEN = { desk: '#8d949c', select: '#1a73e8', guide: '#e8710a', projection: '#d6336c' } as const;

/** Výřez papíru: přiblížení až 40 px na mm papíru (půdorys má 2 px na mm modelu). */
export class PaperViewport extends Viewport {
  override zoomAt(screen: Vec2, k: number) {
    const w = this.toWorld(screen);
    this.s = Math.max(0.2, Math.min(40, this.s * k));
    this.ox = screen.x - w.x * this.s;
    this.oy = screen.y + w.y * this.s;
  }

  override zoomToBox(x0: number, y0: number, x1: number, y1: number, margin = 30) {
    const w = Math.max(1, x1 - x0);
    const h = Math.max(1, y1 - y0);
    this.s = Math.max(
      0.2,
      Math.min(40, Math.min((this.width - 2 * margin) / w, (this.height - 2 * margin) / h)),
    );
    this.ox = this.width / 2 - ((x0 + x1) / 2) * this.s;
    this.oy = this.height / 2 + ((y0 + y1) / 2) * this.s;
  }
}

/** Výřez kresby pohledu: mm modelu → obrazovka přes polohu kresby na papíře. */
function drawingViewport(v: Viewport, at: Vec2, anchor: Vec2, scale: number): Viewport {
  const sub = new Viewport();
  sub.s = v.s / scale;
  sub.ox = v.ox + (at.x - anchor.x / scale) * v.s;
  sub.oy = v.oy - (at.y - anchor.y / scale) * v.s;
  sub.width = v.width;
  sub.height = v.height;
  return sub;
}

export interface SheetPaint {
  readonly ctx: CanvasRenderingContext2D;
  readonly v: Viewport;
  readonly pens: PenTable;
  readonly paper: Paper;
  readonly hairline: boolean;
  /** Tažená kresba: id a posun na papíře (mm) – kreslí se posunutá i s titulkem. */
  readonly drag?: { id: string; delta: Vec2 } | null;
  readonly selected?: string | null;
  readonly guides?: readonly SnapGuide[];
  /** Tažený ořez vybrané kresby (rámeček na papíře, mm). */
  readonly crop?: { readonly x: number; readonly y: number; readonly w: number; readonly h: number } | null;
}

/** Úchopy rámečku vybrané kresby (rohy a středy hran; ořez tahem). */
function paintGrips(ctx: CanvasRenderingContext2D, r: { x: number; y: number; w: number; h: number }) {
  const g = 6;
  ctx.fillStyle = PAPER_BG.light;
  ctx.strokeStyle = SCREEN.select;
  ctx.lineWidth = 1.5;
  for (const fx of [0, 0.5, 1])
    for (const fy of [0, 0.5, 1]) {
      if (fx === 0.5 && fy === 0.5) continue;
      const x = r.x + r.w * fx - g / 2;
      const y = r.y + r.h * fy - g / 2;
      ctx.fillRect(x, y, g, g);
      ctx.strokeRect(x, y, g, g);
    }
}

const shift = (p: Primitive, d: Vec2): Primitive => {
  const t = (q: Vec2) => ({ x: q.x + d.x, y: q.y + d.y });
  if (p.kind === 'text') return { ...p, at: t(p.at) };
  if (p.kind === 'line') return { ...p, points: p.points.map(t) };
  return { ...p, polygon: p.polygon.map(t) };
};

function screenRect(v: Viewport, r: { x: number; y: number; w: number; h: number }) {
  const a = v.toScreen({ x: r.x, y: r.y + r.h });
  return { x: a.x, y: a.y, w: r.w * v.s, h: r.h * v.s };
}

/** Kresba pohledu oříznutá svým rámečkem na papíře. */
function paintClipped(r: RenderContext, content: Drawing, clip: ReturnType<typeof screenRect>) {
  r.ctx.save();
  r.ctx.beginPath();
  r.ctx.rect(clip.x - 1, clip.y - 1, clip.w + 2, clip.h + 2);
  r.ctx.clip();
  drawDrawing(r, content);
  r.ctx.restore();
}

/** Celý výkres na plátno. */
export function paintSheet(p: SheetPaint, sheet: ComposedSheet) {
  const { ctx, v } = p;
  ctx.fillStyle = SCREEN.desk;
  ctx.fillRect(0, 0, v.width, v.height);
  const page = screenRect(v, { x: 0, y: 0, w: sheet.size.width, h: sheet.size.height });
  ctx.fillStyle = PAPER_BG[p.paper];
  ctx.fillRect(page.x, page.y, page.w, page.h);
  const base = { ctx, pens: p.pens, paper: p.paper, hairline: p.hairline };
  for (const d of sheet.drawings) {
    const delta = p.drag?.id === d.drawing.id ? p.drag.delta : { x: 0, y: 0 };
    const at = { x: d.drawing.at.x + delta.x, y: d.drawing.at.y + delta.y };
    const clip = screenRect(v, { ...d.rect, x: d.rect.x + delta.x, y: d.rect.y + delta.y });
    if (d.content) {
      const r = { ...base, v: drawingViewport(v, at, d.drawing.anchor, d.scale), scale: d.scale };
      paintClipped(r, d.content, clip);
    }
    if (d.pending) paintNote(p, clip, 'Kresba 3D pohledu se počítá…');
    else if (d.failed) paintNote(p, clip, 'Kresbu 3D pohledu se nepodařilo spočítat');
  }
  const moved = p.drag;
  const prims = moved
    ? sheet.paper.primitives.map((q) => (q.source.elementId === moved.id ? shift(q, moved.delta) : q))
    : sheet.paper.primitives;
  drawDrawing({ ...base, v, scale: 1 }, { scale: 1, primitives: prims });
  paintImages(ctx, v, sheet.images);
  paintSelection(p, sheet);
}

/** Štítek kresby počítané ve vedlejším vlákně: počítá se, nebo se nepovedla (vidět je poslední hotová). */
function paintNote({ ctx }: SheetPaint, r: { x: number; y: number }, text: string) {
  ctx.save();
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = SCREEN.select;
  ctx.fillRect(r.x, r.y, ctx.measureText(text).width + 12, 20);
  ctx.fillStyle = PAPER_BG.light;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, r.x + 6, r.y + 10);
  ctx.restore();
}

function paintSelection(p: SheetPaint, sheet: ComposedSheet) {
  const { ctx, v } = p;
  const sel = sheet.drawings.find((d) => d.drawing.id === p.selected);
  if (sel) {
    const delta = p.drag?.id === sel.drawing.id ? p.drag.delta : { x: 0, y: 0 };
    const rect = p.crop ?? { ...sel.rect, x: sel.rect.x + delta.x, y: sel.rect.y + delta.y };
    const r = screenRect(v, rect);
    ctx.strokeStyle = SCREEN.select;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(r.x, r.y, r.w, r.h);
    ctx.setLineDash([]);
    if (!p.drag?.delta.x && !p.drag?.delta.y) paintGrips(ctx, r);
  }
  for (const g of p.guides ?? []) {
    ctx.strokeStyle = g.kind === 'projection' ? SCREEN.projection : SCREEN.guide;
    ctx.lineWidth = 1;
    ctx.beginPath();
    if (g.axis === 'x') {
      const x = v.toScreen({ x: g.at, y: 0 }).x;
      ctx.moveTo(x, 0);
      ctx.lineTo(x, v.height);
    } else {
      const y = v.toScreen({ x: 0, y: g.at }).y;
      ctx.moveTo(0, y);
      ctx.lineTo(v.width, y);
    }
    ctx.stroke();
  }
}
