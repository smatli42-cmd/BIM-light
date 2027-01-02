// Vykreslení kresby z jádra na plátno (základy 11, 29, 32). Jádro dává číslo pera, barvu a typ čáry;
// tloušťku v mm na papíře určí až tabulka per pro měřítko pohledu. Čáry mají na obrazovce stálou
// tloušťku (jako Revit), texty, šrafy a čárkování jsou na papíře, takže se zvětšují s přiblížením.
import {
  DIM_TEXT_OVERRIDDEN,
  hasBridge,
  imageFrame,
  paintOrder,
  penWidthMm,
  type Drawing,
  type PenTable,
  type Primitive,
  type Vec2,
} from '@bim-light/core';
import type { Viewport } from '../canvas/viewport.ts';
import { capRatio, drawingFont, fitCapHeight } from './drawing-font.ts';
import { drawHatch } from './hatch.ts';
import { pictureOf, tintedPicture } from './image-cache.ts';
import { screenDash } from './line-dash.ts';
import { canvasDpr, screenLineWidth } from './line-width.ts';
import { forPaper, PAPER_BG, type Paper } from './paper.ts';

export { PX_PER_PAPER_MM } from './line-width.ts';

/** Mez ostrého rohu: ostřejší úhel než ~29° se zkosí (výchozí hodnota PDF / SVG je 4). */
const MITER_LIMIT = 4;
/** Značka přepsaného textu kóty (jen obrazovka, standard 2.21) – barva odhalení jako jiné značky stavu. */
const OVERRIDE_MARK = '#b000c8';

export interface RenderContext {
  readonly ctx: CanvasRenderingContext2D;
  readonly v: Viewport;
  readonly pens: PenTable;
  readonly scale: number;
  /** Podklad výkresu; na tmavém se barvy jen pro zobrazení přemapují (render/paper.ts). */
  readonly paper?: Paper;
  /** Vlasové čáry místo skutečné tloušťky (volba okna, koncepce rozhraní 2 G). */
  readonly hairline?: boolean;
}

export function pathOf(r: RenderContext, pts: readonly Vec2[], closed: boolean) {
  const { ctx, v } = r;
  ctx.beginPath();
  pts.forEach((p, i) => {
    const s = v.toScreen(p);
    if (i === 0) ctx.moveTo(s.x, s.y);
    else ctx.lineTo(s.x, s.y);
  });
  if (closed) ctx.closePath();
}

function line(r: RenderContext, p: Extract<Primitive, { kind: 'line' }>, color?: string, extra = 0) {
  const { ctx } = r;
  pathOf(r, p.points, p.closed);
  // Roh lomené čáry ostrý, volné konce ploché (pokyn uživatele 2026-12-15, standard 2.17).
  ctx.lineJoin = 'miter';
  ctx.miterLimit = MITER_LIMIT;
  ctx.lineCap = 'butt';
  ctx.strokeStyle = color ?? p.stroke.color;
  ctx.lineWidth =
    screenLineWidth(penWidthMm(r.pens, p.stroke.pen, r.scale), !!r.hairline, canvasDpr(ctx)) + extra;
  ctx.setLineDash(screenDash(p.stroke.lineType, p.points, p.closed, r.scale, r.v.s));
  ctx.stroke();
  ctx.setLineDash([]);
}

function underline(
  ctx: CanvasRenderingContext2D,
  p: { align?: string; text: string },
  y: number,
  px: number,
) {
  const w = ctx.measureText(p.text).width;
  const x0 = p.align === 'left' ? 0 : p.align === 'right' ? -w : -w / 2;
  ctx.strokeStyle = OVERRIDE_MARK;
  ctx.lineWidth = Math.max(1, px / 10);
  ctx.beginPath();
  ctx.moveTo(x0, y + px * 0.15);
  ctx.lineTo(x0 + w, y + px * 0.15);
  ctx.stroke();
}

function text(r: RenderContext, p: Extract<Primitive, { kind: 'text' }>, color?: string, extra = 0) {
  const { ctx, v } = r;
  const px = p.heightMm * r.scale * v.s;
  if (px < 3) return;
  const at = v.toScreen(p.at);
  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.rotate(-p.angle);
  const fit = fitCapHeight(px, capRatio(ctx, p.bold, p.font));
  ctx.font = `${p.italic ? 'italic ' : ''}${drawingFont(fit.fontPx, p.bold, p.font)}`;
  if (p.spacingMm) ctx.letterSpacing = `${p.spacingMm * r.scale * v.s}px`;
  ctx.textAlign = p.align ?? 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 3;
  ctx.strokeStyle = PAPER_BG[r.paper ?? 'light'];
  if (!p.plain) ctx.strokeText(p.text, 0, fit.baseline);
  ctx.fillStyle = color ?? p.color;
  ctx.fillText(p.text, 0, fit.baseline);
  // Kóta s přepsaným textem: podtržení jen na obrazovce (standard ručního kreslení 2.21; tisk jde přes export).
  if (p.source.role === DIM_TEXT_OVERRIDDEN) underline(ctx, p, fit.baseline, fit.fontPx);
  // Zvýrazněný text je tučnější: obtah barvou zvýraznění (render/highlight.ts).
  if (extra > 0) {
    ctx.lineWidth = extra / 2;
    ctx.strokeStyle = color ?? p.color;
    ctx.strokeText(p.text, 0, fit.baseline);
  }
  ctx.restore();
}

/** Obrázek na místo svých rohů (i natočený); dokud se nenačte, nekreslí se nic a po načtení se plátno překreslí. */
function image(r: RenderContext, p: Extract<Primitive, { kind: 'image' }>) {
  const img = pictureOf(p.src);
  if (!img || p.transparency >= 100) return;
  const f = imageFrame(p, (q) => r.v.toScreen(q));
  if (!f) return;
  r.ctx.save();
  r.ctx.globalAlpha = 1 - p.transparency / 100;
  const own = p.tint ? tintedPicture(img, p.tint) : img;
  if (f.straight) r.ctx.drawImage(own, f.at.x, f.at.y, f.u.x, f.v.y);
  else {
    const [w, h] = [img.naturalWidth, img.naturalHeight];
    r.ctx.transform(f.u.x / w, f.u.y / w, f.v.x / h, f.v.y / h, f.at.x, f.at.y);
    r.ctx.drawImage(own, 0, 0);
  }
  r.ctx.restore();
}

/**
 * Vykreslí jedno primitivum; `color` přebarví (výběr, zvýraznění), `extra` ztlustí čáry a text o px obrazovky
 * (grafika výběru, ne kresby – render/highlight.ts).
 */
export function drawPrimitive(r: RenderContext, p: Primitive, color?: string, extra = 0) {
  const { ctx } = r;
  if (p.kind === 'line') return line(r, p, color, extra);
  if (p.kind === 'text') return text(r, p, color, extra);
  if (p.kind === 'image') return image(r, p);
  if (p.kind === 'fill') {
    pathOf(r, p.polygon, true);
    ctx.globalAlpha = 1 - p.transparency / 100;
    ctx.fillStyle = p.color;
    ctx.fill();
    // Tenký okraj stejnou barvou zakryje šev mezi sousedními výplněmi (pokos v rohu).
    ctx.strokeStyle = p.color;
    ctx.lineWidth = 1;
    if (!(p.transparency > 0 && hasBridge(p.polygon))) ctx.stroke();
    ctx.globalAlpha = 1;
    return;
  }
  drawHatch(r, p);
}

export function drawDrawing(r: RenderContext, d: Drawing) {
  const paper = r.paper ?? 'light';
  const prims = paper === 'light' ? d.primitives : d.primitives.map((p) => forPaper(p, paper));
  for (const p of paintOrder(prims)) drawPrimitive(r, p);
}
