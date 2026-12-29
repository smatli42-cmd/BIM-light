// Modré úrovně podlaží v okně řezu (pokyn uživatele 2026-12-19, vzor Revit Levels): pomocné značky jen na
// obrazovce, do tisku nejdou. Čárkovaná čára přes kresbu, na obou koncích šipka hrotem na konci čáry, odkazová
// čára šikmo ven a vodorovně pod textem, nad ní název a výška. Velikosti v px obrazovky (jako úchopy), takže
// značky jsou čitelné při každém přiblížení. Geometrie úrovní je v jádře (sectionStoreyLevels).
import type { StoreyLevel, Vec2 } from '@bim-light/core';
import type { Viewport } from '../canvas/viewport.ts';
import { AUX } from './overlay.ts';
import { uiPx } from '../session/ui-scale.ts';

export type LevelSide = 'left' | 'right';
export type HeadPart = 'end' | 'name' | 'value';

interface Box {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** Značka na jednom konci úrovně v px obrazovky. */
export interface LevelHead {
  readonly side: LevelSide;
  readonly tip: Vec2;
  readonly knee: Vec2;
  readonly shelf: Vec2;
  readonly name: Box;
  readonly value: Box;
}

const font = () => `${uiPx(12)}px system-ui, sans-serif`;
/** Šířka textu bez plátna (hledání pod myší): odhad na znak. */
const textW = (l: StoreyLevel) => Math.max(l.name.length, l.value.length) * uiPx(7) + uiPx(6);

/** Šířka značky vedle konce čáry (px): při přiblížení na celou kresbu se musí vejít do okna. */
export const headWidth = (l: StoreyLevel) => uiPx(12) + textW(l);

export function levelHead(v: Viewport, l: StoreyLevel, side: LevelSide): LevelHead {
  const dir = side === 'left' ? -1 : 1;
  const tip = v.toScreen({ x: side === 'left' ? l.x0 : l.x1, y: l.z });
  const k = uiPx(12);
  const knee = { x: tip.x + dir * k, y: tip.y - k };
  const w = textW(l);
  const shelf = { x: knee.x + dir * w, y: knee.y };
  const x = Math.min(knee.x, shelf.x);
  const h = uiPx(15);
  return { side, tip, knee, shelf, value: { x, y: knee.y - h, w, h }, name: { x, y: knee.y - 2 * h, w, h } };
}

const inBox = (b: Box, p: Vec2) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h;

/** Část značky pod bodem obrazovky `p`: konec (šipka), název, nebo výška; null = mimo. */
export function headPartAt(h: LevelHead, p: Vec2): HeadPart | null {
  if (Math.hypot(p.x - h.tip.x, p.y - h.tip.y) <= uiPx(8)) return 'end';
  if (inBox(h.value, p)) return 'value';
  return inBox(h.name, p) ? 'name' : null;
}

function arrow(ctx: CanvasRenderingContext2D, h: LevelHead) {
  const dx = h.knee.x - h.tip.x;
  const dy = h.knee.y - h.tip.y;
  const len = Math.hypot(dx, dy) || 1;
  const [ux, uy] = [dx / len, dy / len];
  const a = uiPx(8);
  const b = uiPx(3.5);
  ctx.beginPath();
  ctx.moveTo(h.tip.x, h.tip.y);
  ctx.lineTo(h.tip.x + ux * a - uy * b, h.tip.y + uy * a + ux * b);
  ctx.lineTo(h.tip.x + ux * a + uy * b, h.tip.y + uy * a - ux * b);
  ctx.closePath();
  ctx.fill();
}

function head(ctx: CanvasRenderingContext2D, l: StoreyLevel, h: LevelHead) {
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(h.tip.x, h.tip.y);
  ctx.lineTo(h.knee.x, h.knee.y);
  ctx.lineTo(h.shelf.x, h.shelf.y);
  ctx.stroke();
  arrow(ctx, h);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(l.value, h.value.x + uiPx(3), h.value.y + h.value.h - uiPx(3));
  ctx.fillText(l.name, h.name.x + uiPx(3), h.name.y + h.name.h - uiPx(3));
}

/** Nakreslí úroveň: čárkovaná čára a značky na obou koncích (zvýrazněná = silnější). */
export function paintLevel(ctx: CanvasRenderingContext2D, v: Viewport, l: StoreyLevel, strong = false) {
  const a = v.toScreen({ x: l.x0, y: l.z });
  const b = v.toScreen({ x: l.x1, y: l.z });
  ctx.save();
  ctx.strokeStyle = ctx.fillStyle = AUX;
  ctx.lineWidth = strong ? 2 : 1;
  ctx.font = font();
  ctx.setLineDash([uiPx(8), uiPx(4)]);
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  for (const side of ['left', 'right'] as const) head(ctx, l, levelHead(v, l, side));
  ctx.restore();
}
