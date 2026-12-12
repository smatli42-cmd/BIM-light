// Úchopy rámečku vybrané kresby (výkres pro truhláře, 2026-12-12): tah hrany nebo rohu ořízne kresbu
// (sheet.cropDrawing v mm pohledu); obsah stojí, mění se jen rámeček. Stejně pro všechny druhy kreseb.
import { composeSheet, fromPaper, type Model, type Vec2 } from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';

/** Vzdálenost od hrany rámečku, ve které tah ořezává (px). */
const GRIP_PX = 6;
/** Nejmenší ořez na papíře (mm). */
const MIN_MM = 5;

export interface Edges {
  readonly l: boolean;
  readonly r: boolean;
  readonly b: boolean;
  readonly t: boolean;
}
export interface PaperRect {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface CropDrag {
  readonly id: string;
  readonly edges: Edges;
  rect: PaperRect;
}

const rectOf = (m: Model, sheetId: string, id: string) =>
  composeSheet(m, sheetId)?.drawings.find((d) => d.drawing.id === id) ?? null;

/** Hrany rámečku kresby `id` pod bodem papíru `p`, nebo null. */
export function edgesAt(m: Model, sheetId: string, id: string, p: Vec2, v: Viewport): Edges | null {
  const r = rectOf(m, sheetId, id)?.rect;
  if (!r) return null;
  const tol = GRIP_PX / v.s;
  const inX = p.x > r.x - tol && p.x < r.x + r.w + tol;
  const inY = p.y > r.y - tol && p.y < r.y + r.h + tol;
  const e = {
    l: inY && Math.abs(p.x - r.x) < tol,
    r: inY && Math.abs(p.x - (r.x + r.w)) < tol,
    b: inX && Math.abs(p.y - r.y) < tol,
    t: inX && Math.abs(p.y - (r.y + r.h)) < tol,
  };
  return e.l || e.r || e.b || e.t ? e : null;
}

export function startCrop(m: Model, sheetId: string, id: string, edges: Edges): CropDrag | null {
  const r = rectOf(m, sheetId, id)?.rect;
  return r ? { id, edges, rect: { ...r } } : null;
}

/** Posune tažené hrany na bod papíru `p` (nejmenší ořez MIN_MM). */
export function moveCrop(c: CropDrag, start: PaperRect, p: Vec2) {
  let { x, y, w, h } = start;
  const right = x + w;
  const top = y + h;
  if (c.edges.l) x = Math.min(p.x, right - MIN_MM);
  if (c.edges.r) w = Math.max(p.x, x + MIN_MM) - x;
  else w = right - x;
  if (c.edges.b) y = Math.min(p.y, top - MIN_MM);
  if (c.edges.t) h = Math.max(p.y, y + MIN_MM) - y;
  else h = top - y;
  c.rect = { x, y, w, h };
}

/** Ořez v mm pohledu z rámečku na papíře (pro sheet.cropDrawing). */
export function cropParams(m: Model, sheetId: string, c: CropDrag) {
  const placed = rectOf(m, sheetId, c.id);
  if (!placed) return null;
  const d = placed.drawing;
  const a = fromPaper(d, placed.scale, { x: c.rect.x, y: c.rect.y });
  const b = fromPaper(d, placed.scale, { x: c.rect.x + c.rect.w, y: c.rect.y + c.rect.h });
  return { sheetId, drawingId: c.id, crop: { min: a, max: b } };
}

/** Kurzor nad hranou: ↔, ↕ nebo úhlopříčka v rohu. */
export function cropCursor(e: Edges | null): string {
  if (!e) return '';
  if ((e.l && e.t) || (e.r && e.b)) return 'nwse-resize';
  if ((e.r && e.t) || (e.l && e.b)) return 'nesw-resize';
  return e.l || e.r ? 'ew-resize' : 'ns-resize';
}
