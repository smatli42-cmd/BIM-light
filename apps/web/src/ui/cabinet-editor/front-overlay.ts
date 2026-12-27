// Vrstva nad pohledem na čelo v editoru skříně (navrh-editor-skrine 2.3–2.4, E2): vybrané přihrádky
// zmodrají, kolem čela trvalé řetězové kóty. Číslo kóty je klikací (políčko otevře EditorCanvas). Jen
// zobrazení – data dává jádro (editorSpaceRects, editorDims), změny dělají příkazy cabinet.*.
import {
  editorDims,
  editorPlanDims,
  viewMap,
  editorSpaceRects,
  type Cabinet,
  type EditorDim,
  type EditorSpaceRect,
  type Model,
  type SpotView,
  type Vec2,
} from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import { AUX, SELECT } from '../../render/overlay.ts';
import { pickedSpacesOf } from '../../session/cabinet-board.ts';
import { uiPx } from '../../session/ui-scale.ts';
import { paintFrontChain } from './core-chain.ts';

/** Číslo kóty na obrazovce: střed a poloviční rozměry obdélníku pro klik. */
export interface DimLabel {
  readonly dim: EditorDim;
  readonly x: number;
  readonly y: number;
  readonly hw: number;
  readonly hh: number;
}

/** Kóty a přihrádky podle verze modelu – výběr přihrádky ani velikost okna je nepřepočítává. */
const cache = new WeakMap<Model, Map<string, { dims: EditorDim[]; rects: EditorSpaceRect[] }>>();

function laid(m: Model, c: Cabinet) {
  let byId = cache.get(m);
  if (!byId) cache.set(m, (byId = new Map()));
  let hit = byId.get(c.id);
  if (!hit) byId.set(c.id, (hit = { dims: editorDims(m, c), rects: editorSpaceRects(m, c) }));
  return hit;
}

const same = (a: readonly number[], b: readonly number[]) =>
  a.length === b.length && a.every((v, i) => v === b[i]);

function paintSpaces(ctx: CanvasRenderingContext2D, v: Viewport, m: Model, c: Cabinet) {
  const picked = pickedSpacesOf(c.id);
  if (!picked.length) return;
  const all = laid(m, c).rects;
  ctx.fillStyle = 'rgba(21, 101, 192, 0.14)';
  ctx.strokeStyle = SELECT;
  ctx.lineWidth = 2;
  for (const r of all) {
    if (!picked.some((p) => p.length <= r.path.length && same(p, r.path.slice(0, p.length)))) continue;
    const [a, b] = [v.toScreen(r.a), v.toScreen(r.b)];
    const [x, y, w, h] = [Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y)];
    ctx.fillRect(x, y, w, h);
    ctx.strokeRect(x, y, w, h);
  }
}

/** Kótovací čára s pomocnými čarami a značkami, číslo uprostřed; vrátí obdélník čísla. */
export function paintDim(ctx: CanvasRenderingContext2D, v: Viewport, d: EditorDim): DimLabel {
  const on = (p: { x: number; y: number }) =>
    v.toScreen(d.dir === 'h' ? { x: p.x, y: d.at } : { x: d.at, y: p.y });
  const [a, b] = [on(d.a), on(d.b)];
  const [ea, eb] = [v.toScreen(d.a), v.toScreen(d.b)];
  ctx.beginPath();
  ctx.moveTo(ea.x, ea.y);
  ctx.lineTo(a.x, a.y);
  ctx.moveTo(eb.x, eb.y);
  ctx.lineTo(b.x, b.y);
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  for (const p of [a, b]) {
    ctx.moveTo(p.x - 4, p.y + 4);
    ctx.lineTo(p.x + 4, p.y - 4);
  }
  ctx.stroke();
  const text = String(d.value);
  const w = ctx.measureText(text).width + 6;
  const h = uiPx(16);
  const x = (a.x + b.x) / 2;
  const y = (a.y + b.y) / 2;
  // Svislá na obrazovce (natočená skříň má v editoru půdorys vždy čelem dolů, kóta se otočí s ní).
  const up = Math.abs(b.y - a.y) > Math.abs(b.x - a.x);
  ctx.save();
  ctx.translate(x, y);
  if (up) ctx.rotate(-Math.PI / 2);
  ctx.fillText(text, 0, -3);
  ctx.restore();
  // Číslo leží nad kótovací čarou (u svislé kóty vlevo od ní – text je otočený).
  return !up
    ? { dim: d, x, y: y - h / 2, hw: w / 2, hh: h / 2 }
    : { dim: d, x: x - h / 2, y, hw: h / 2, hh: w / 2 };
}

/** Styl kót editoru (pomocná barva, písmo rozhraní). */
export function dimStyle(ctx: CanvasRenderingContext2D, color = AUX) {
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 1;
  // Stejné číslo jako kóty velké kresby (draw.tsx: 11,5 bodu tučně).
  ctx.font = `600 ${uiPx(11.5 / 1.2)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
}

/** Přihrádky a kóty na čele; vrátí čísla kót pro klik. */
export function paintFrontOverlay(
  ctx: CanvasRenderingContext2D,
  v: Viewport,
  m: Model,
  c: Cabinet,
): DimLabel[] {
  paintSpaces(ctx, v, m, c);
  dimStyle(ctx);
  paintFrontChain(ctx, v, m, c);
  return laid(m, c).dims.map((d) => paintDim(ctx, v, d));
}

/** Hlavní kóta půdorysu: celková hloubka (rozhodnutí uživatele 2026-12-11 – 5); číslo jde přepsat. */
export function paintPlanDims(
  ctx: CanvasRenderingContext2D,
  v: Viewport,
  m: Model,
  c: Cabinet,
  kind: string,
) {
  if (kind !== 'plan') return [];
  dimStyle(ctx);
  return editorPlanDims(m, c).map((d) => paintDim(ctx, v, d));
}

/** Lokální body (0, 0) a (1000, 1000) pohledu na plátně – pro testy (x0, y0, x1, y1). */
export function localMarks(v: Viewport, m: Model, c: Cabinet, kind: SpotView): number[] {
  const map = ({ x, y }: Vec2) => viewMap(m, c, kind).to({ x, y });
  const r = (n: number) => Math.round(n * 10) / 10;
  return [map({ x: 0, y: 0 }), map({ x: 1000, y: 1000 })]
    .map((p) => v.toScreen(p))
    .flatMap((p) => [r(p.x), r(p.y)]);
}

/** Číslo kóty pod bodem obrazovky. */
export function dimLabelAt(labels: readonly DimLabel[], x: number, y: number): DimLabel | null {
  return labels.find((l) => Math.abs(x - l.x) <= l.hw + 2 && Math.abs(y - l.y) <= l.hh + 2) ?? null;
}
