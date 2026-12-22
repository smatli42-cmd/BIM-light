// Podklad obrysu dílu šablony v Editoru 2D (PS7, stavy E1 a E2 makety): modrý čárkovaný rám = rozměr dílu podle
// měr s kótami a jmény měr, šedě čárkovaně ostatní díly. Jen obrazovka – do výkresu ani do obrysu nepatří.
import type { OutlineFrame, OutlineSize, Vec2 } from '@bim-light/core';
import { AUX } from '../../render/overlay.ts';
import { PAPER_BG, type Paper } from '../../render/paper.ts';
import { uiPx } from '../../session/ui-scale.ts';

type Ctx = CanvasRenderingContext2D;
type ToScreen = (p: Vec2) => Vec2;

/** Šedá podkladu (barva rozhraní, ne kresby modelu). */
const OTHERS = '#9a9a9a';
const DASH = [6, 4];
const TICK = 4;
/** Odstup kóty od rámu a místo pro ni při přiblížení na celé (px). */
const DIM_GAP = 34;

function path(ctx: Ctx, pts: readonly Vec2[], close: boolean) {
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  if (close) ctx.closePath();
  ctx.stroke();
}

const font = (bold: boolean) => `${bold ? '600 ' : ''}${uiPx(12)}px system-ui, sans-serif`;

/** Popisek kóty: jméno míry a tučná hodnota na podkladu papíru; `align` = kde leží bod popisku. */
function label(ctx: Ctx, at: Vec2, size: OutlineSize, align: 'center' | 'right', paper: Paper) {
  const name = size.key ? `${size.key} ` : '';
  const value = String(Math.round(size.value * 10) / 10).replace('.', ',');
  ctx.font = font(false);
  const nameW = ctx.measureText(name).width;
  ctx.font = font(true);
  const w = nameW + ctx.measureText(value).width;
  const x = align === 'center' ? at.x - w / 2 : at.x - w;
  const h = uiPx(12) + 8;
  ctx.fillStyle = PAPER_BG[paper];
  ctx.fillRect(x - 6, at.y - h / 2, w + 12, h);
  ctx.fillStyle = AUX;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x + nameW, at.y);
  ctx.font = font(false);
  ctx.fillText(name, x, at.y);
  ctx.textBaseline = 'alphabetic';
}

function dims(ctx: Ctx, f: OutlineFrame, lo: Vec2, hi: Vec2, paper: Paper) {
  const y = lo.y + DIM_GAP;
  const x = lo.x - DIM_GAP;
  path(
    ctx,
    [
      { x: lo.x - 5, y },
      { x: hi.x + 5, y },
    ],
    false,
  );
  path(
    ctx,
    [
      { x, y: hi.y - 5 },
      { x, y: lo.y + 5 },
    ],
    false,
  );
  for (const c of [
    { x: lo.x, y },
    { x: hi.x, y },
    { x, y: lo.y },
    { x, y: hi.y },
  ])
    path(
      ctx,
      [
        { x: c.x - TICK, y: c.y + TICK },
        { x: c.x + TICK, y: c.y - TICK },
      ],
      false,
    );
  label(ctx, { x: (lo.x + hi.x) / 2, y }, f.w, 'center', paper);
  label(ctx, { x: x - 9, y: (lo.y + hi.y) / 2 }, f.h, 'right', paper);
}

export function paintOutlineFrame(ctx: Ctx, f: OutlineFrame, toScreen: ToScreen, paper: Paper) {
  ctx.lineWidth = 1;
  ctx.setLineDash(DASH);
  ctx.strokeStyle = OTHERS;
  for (const ring of f.others) path(ctx, ring.map(toScreen), true);
  ctx.strokeStyle = AUX;
  const [lo, hi] = [toScreen({ x: 0, y: 0 }), toScreen({ x: f.w.value, y: f.h.value })];
  path(ctx, [lo, { x: hi.x, y: lo.y }, hi, { x: lo.x, y: hi.y }], true);
  ctx.setLineDash([]);
  dims(ctx, f, lo, hi, paper);
  ctx.font = font(false);
  ctx.fillStyle = OTHERS;
  ctx.fillText('modrý rámeček = rozměr dílu podle měr', lo.x + 8, hi.y - 16);
  // Nízký rám popisek nepojme.
  if (!f.others.length || lo.y - hi.y < 60) return;
  ctx.textAlign = 'center';
  ctx.fillText('šedě čárkovaně: ostatní díly', (lo.x + hi.x) / 2, (lo.y + hi.y) / 2);
  ctx.textAlign = 'start';
}

/** Okraje kolem kresby, aby se vešly kóty rámu i popisky (px). */
const PAD = { left: 130, right: 60, top: 60, bottom: 70 };

type Box = readonly [x0: number, y0: number, x1: number, y1: number];

/** Výřez, do kterého se vejde kresba, rám dílu i jeho kóty (plátno W × H px). */
export function outlineFit(f: OutlineFrame, pts: readonly Vec2[], W: number, H: number): Box {
  const all = [...pts, { x: 0, y: 0 }, { x: f.w.value, y: f.h.value }];
  const [xs, ys] = [all.map((p) => p.x), all.map((p) => p.y)];
  const [x0, y0, x1, y1] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  const w = Math.max(100, W - PAD.left - PAD.right);
  const h = Math.max(100, H - PAD.top - PAD.bottom);
  const mm = Math.max((x1 - x0) / w, (y1 - y0) / h, 0.01);
  return [x0 - PAD.left * mm, y0 - PAD.bottom * mm, x1 + PAD.right * mm, y1 + PAD.top * mm];
}
