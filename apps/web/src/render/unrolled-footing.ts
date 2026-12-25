// Kresba okna Rozvinutý pas (Z3, maketa N5): zemina pod spárou, bednění po tvárnicích, beton modře, rámečky výšek,
// upravený terén, kóty úseků a úchyty na svislých hranách odskoků. Prvky okna programu, na výkres nejdou.
import {
  elevationText,
  formatLength,
  openingTexts,
  type Id,
  type PlanePolygon,
  type UnrolledFooting,
  type Vec2,
} from '@bim-light/core';
import type { Viewport } from '../canvas/viewport.ts';
import { uiPx } from '../session/ui-scale.ts';
import { drawingFont } from './drawing-font.ts';
import { AUX, SELECT, type Ctx } from './overlay.ts';

const INK = '#111';
const SOIL = '#8b8b8b';
const GROUND = '#6b4a1c';
/** Zemina se kreslí tolik pod nejnižší spáru (mm). */
const UNDER = 400;

const lowest = (u: UnrolledFooting) => Math.min(...u.segments.map((x) => x.bottom));

/** Meze kresby v mm pro přiblížení na celé okno. */
export function unrolledBox(u: UnrolledFooting): readonly [number, number, number, number] {
  return [0, lowest(u) - UNDER - 900, u.length, Math.max(u.top, u.ground) + 400];
}

/** Výška kótovací čáry na obrazovce (px). */
export const dimLineY = (u: UnrolledFooting, v: Viewport): number =>
  Math.max(
    v.toScreen({ x: 0, y: lowest(u) - UNDER }).y + uiPx(24),
    // Pod rámečkem výšky nejnižší spáry i při oddálení.
    v.toScreen({ x: 0, y: lowest(u) }).y + uiPx(44),
  );

/** Kóty úseků: text, jeho střed v px a hodnota. */
export function segmentDims(u: UnrolledFooting, v: Viewport) {
  const y = dimLineY(u, v) - uiPx(9);
  return u.segments.map(({ from, to }) => ({
    at: { x: v.toScreen({ x: (from + to) / 2, y: 0 }).x, y },
    value: to - from,
    text: formatLength(to - from),
  }));
}

/** Úchyt odskoku: střed svislé hrany. */
export const gripAt = (st: UnrolledFooting['steps'][number], v: Viewport): Vec2 =>
  v.toScreen({ x: st.at, y: (st.low + st.high) / 2 });

function trace(ctx: Ctx, v: Viewport, shape: readonly PlanePolygon[]) {
  ctx.beginPath();
  for (const ring of shape.flatMap((p) => [p.outer, ...p.holes])) {
    ring.forEach((p, i) => {
      const q = v.toScreen(p);
      if (i) ctx.lineTo(q.x, q.y);
      else ctx.moveTo(q.x, q.y);
    });
    ctx.closePath();
  }
}

function line(ctx: Ctx, a: Vec2, b: Vec2) {
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}

function label(ctx: Ctx, text: string, at: Vec2, align: CanvasTextAlign = 'center') {
  ctx.font = drawingFont(uiPx(11));
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#fff';
  ctx.strokeText(text, at.x, at.y);
  ctx.fillStyle = INK;
  ctx.fillText(text, at.x, at.y);
}

function drawSoil(ctx: Ctx, v: Viewport, u: UnrolledFooting) {
  const low = lowest(u) - UNDER;
  ctx.save();
  ctx.beginPath();
  for (const { from, to, bottom } of u.segments) {
    const [a, b] = [v.toScreen({ x: from, y: bottom }), v.toScreen({ x: to, y: low })];
    ctx.rect(a.x, a.y, b.x - a.x, b.y - a.y);
  }
  ctx.clip();
  ctx.strokeStyle = SOIL;
  ctx.lineWidth = 0.7;
  const [a, b] = [v.toScreen({ x: 0, y: u.top }), v.toScreen({ x: u.length, y: low })];
  const h = b.y - a.y;
  // Rostlá zemina: skupiny po třech čarách pod 45°.
  for (let x = a.x - h; x < b.x; x += 21)
    for (const d of [0, 3.5, 7]) line(ctx, { x: x + d, y: b.y }, { x: x + d + h, y: a.y });
  ctx.restore();
}

function drawParts(ctx: Ctx, v: Viewport, u: UnrolledFooting) {
  for (const p of u.parts.filter((x) => !x.main)) {
    trace(ctx, v, p.shape);
    ctx.fillStyle = '#fff';
    ctx.fill('evenodd');
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.6;
    for (const [a, b] of p.rows) line(ctx, v.toScreen(a), v.toScreen(b));
    trace(ctx, v, p.shape);
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  for (const p of u.parts.filter((x) => x.main)) {
    trace(ctx, v, p.shape);
    ctx.fillStyle = '#fff';
    ctx.fill('evenodd');
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = AUX;
    ctx.fill('evenodd');
    ctx.globalAlpha = 1;
    ctx.strokeStyle = AUX;
    ctx.lineWidth = 2;
    ctx.stroke();
    // Hrana, od které se bok zkosí.
    ctx.lineWidth = 1;
    for (const [a, b] of p.slopes) line(ctx, v.toScreen(a), v.toScreen(b));
  }
}

function drawOpenings(ctx: Ctx, v: Viewport, u: UnrolledFooting, hover: Id | null) {
  for (const o of u.openings) {
    const { at, width, shape, id } = o.opening;
    const [a, b] = [v.toScreen({ x: at - width / 2, y: o.z1 }), v.toScreen({ x: at + width / 2, y: o.z0 })];
    ctx.beginPath();
    if (shape === 'circle') ctx.arc((a.x + b.x) / 2, (a.y + b.y) / 2, (b.x - a.x) / 2, 0, 2 * Math.PI);
    else ctx.rect(a.x, a.y, b.x - a.x, b.y - a.y);
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.strokeStyle = hover === id ? SELECT : INK;
    ctx.lineWidth = hover === id ? 2.4 : 1.2;
    ctx.stroke();
    label(ctx, openingTexts(o)[0], { x: (a.x + b.x) / 2, y: a.y - uiPx(8) });
  }
}

function drawLevels(ctx: Ctx, v: Viewport, u: UnrolledFooting) {
  const [w, h] = [uiPx(42), uiPx(17)];
  for (const { from, to, bottom } of u.segments) {
    const p = v.toScreen({ x: (from + to) / 2, y: bottom });
    const top = p.y + uiPx(7);
    ctx.fillStyle = '#fff';
    ctx.fillRect(p.x - w / 2, top, w, h);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1;
    ctx.strokeRect(p.x - w / 2, top, w, h);
    label(ctx, elevationText(bottom), { x: p.x, y: top + h / 2 });
  }
}

/** Upravený terén hnědě, popisky obou horních čar a nejmenší krytí u nejmělčího úseku. */
function drawGround(ctx: Ctx, v: Viewport, u: UnrolledFooting) {
  ctx.strokeStyle = GROUND;
  ctx.lineWidth = 2.2;
  line(ctx, v.toScreen({ x: -500, y: u.ground }), v.toScreen({ x: u.length + 300, y: u.ground }));
  const y = v.toScreen({ x: 0, y: Math.max(u.top, u.ground) }).y - uiPx(10);
  label(ctx, `horní líc ${elevationText(u.top)}`, { x: v.toScreen({ x: 0, y: 0 }).x + 4, y }, 'left');
  label(ctx, 'hnědě upravený terén', { x: v.toScreen({ x: u.length, y: 0 }).x, y }, 'right');
  const high = Math.max(...u.segments.map((x) => x.bottom));
  const seg = u.segments.find((x) => x.bottom === high);
  if (!seg || u.ground - high <= 0) return;
  const x = v.toScreen({ x: seg.to, y: 0 }).x - uiPx(7);
  const [a, b] = [v.toScreen({ x: 0, y: u.ground }).y, v.toScreen({ x: 0, y: high }).y];
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.8;
  line(ctx, { x, y: a }, { x, y: b });
  ctx.save();
  ctx.translate(x - uiPx(8), (a + b) / 2);
  ctx.rotate(-Math.PI / 2);
  label(ctx, formatLength(u.ground - high), { x: 0, y: 0 });
  ctx.restore();
}

function drawDims(ctx: Ctx, v: Viewport, u: UnrolledFooting) {
  const y = dimLineY(u, v);
  const xs = [0, ...u.segments.map((x) => x.to)].map((x) => v.toScreen({ x, y: 0 }).x);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.7;
  line(ctx, { x: (xs[0] ?? 0) - 4, y }, { x: (xs[xs.length - 1] ?? 0) + 4, y });
  for (const x of xs) {
    line(ctx, { x, y: y - 4 }, { x, y: y + 4 });
    line(ctx, { x: x - 3, y: y + 3 }, { x: x + 3, y: y - 3 });
  }
  for (const d of segmentDims(u, v)) label(ctx, d.text, d.at);
}

function drawSteps(ctx: Ctx, v: Viewport, u: UnrolledFooting, hover: Id | null) {
  for (const st of u.steps) {
    const p = gripAt(st, v);
    if (hover === st.id) {
      ctx.strokeStyle = SELECT;
      ctx.lineWidth = 4;
      line(ctx, v.toScreen({ x: st.at, y: st.low }), v.toScreen({ x: st.at, y: st.high }));
    }
    ctx.fillStyle = hover === st.id ? AUX : '#fff';
    ctx.strokeStyle = AUX;
    ctx.lineWidth = 1.6;
    ctx.fillRect(p.x - 4, p.y - 4, 8, 8);
    ctx.strokeRect(p.x - 4, p.y - 4, 8, 8);
  }
}

export function paintUnrolled(ctx: Ctx, v: Viewport, u: UnrolledFooting, hover: Id | null) {
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, v.width, v.height);
  drawSoil(ctx, v, u);
  drawParts(ctx, v, u);
  drawOpenings(ctx, v, u, hover);
  drawLevels(ctx, v, u);
  drawGround(ctx, v, u);
  drawDims(ctx, v, u);
  drawSteps(ctx, v, u, hover);
}
