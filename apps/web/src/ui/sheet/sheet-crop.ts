// Úchopy rámečku vybrané kresby (výkres pro truhláře, 2026-12-12): tah hrany nebo rohu ořízne kresbu
// (sheet.cropDrawing v mm pohledu); obsah stojí, mění se jen rámeček. Stejně pro všechny druhy kreseb.
import { drawingRect, fromPaper, sourceInfo, type Model, type Vec2 } from '@bim-light/core';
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

/** Kresba a její rámeček na papíře; jen kresba s existujícím pohledem (chybějící se neořezává). */
function placed(m: Model, sheetId: string, id: string) {
  const d = m.sheets[sheetId]?.drawings.find((x) => x.id === id);
  const info = d && sourceInfo(m, d.source);
  return d && info ? { drawing: d, scale: info.scale, rect: drawingRect(m, d) } : null;
}

/** Hrany rámečku kresby `id` pod bodem papíru `p`, nebo null. */
export function edgesAt(m: Model, sheetId: string, id: string, p: Vec2, v: Viewport): Edges | null {
  const r = placed(m, sheetId, id)?.rect;
  if (!r) return null;
  // Malá kresba: pás úchopu nejvýš čtvrtina rámečku, ať jde chytit za vnitřek a posunout.
  const tol = Math.min(GRIP_PX / v.s, Math.min(r.w, r.h) / 4);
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
  const r = placed(m, sheetId, id)?.rect;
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
  const p = placed(m, sheetId, c.id);
  if (!p) return null;
  const d = p.drawing;
  const a = fromPaper(d, p.scale, { x: c.rect.x, y: c.rect.y });
  const b = fromPaper(d, p.scale, { x: c.rect.x + c.rect.w, y: c.rect.y + c.rect.h });
  // Otočená kresba má rohy rámečku v pohledu prohozené.
  const min = { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y) };
  const max = { x: Math.max(a.x, b.x), y: Math.max(a.y, b.y) };
  return { sheetId, drawingId: c.id, crop: { min, max } };
}

/** Kurzor nad hranou: ↔, ↕ nebo úhlopříčka v rohu. */
export function cropCursor(e: Edges | null): string {
  if (!e) return '';
  if ((e.l && e.t) || (e.r && e.b)) return 'nwse-resize';
  if ((e.r && e.t) || (e.l && e.b)) return 'nesw-resize';
  return e.l || e.r ? 'ew-resize' : 'ns-resize';
}
