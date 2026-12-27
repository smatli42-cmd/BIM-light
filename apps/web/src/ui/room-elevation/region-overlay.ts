// Pomocná kresba dělení ploch v okně výkresu obkladu (jen obrazovka): vybrané díly obrysem výběru, při
// kreslení čárkovaný obdélník (Plocha) nebo čára nástroje Dělit přes cílový díl s popiskem přichycení.
import {
  elevationDividerById,
  elevationParts,
  toDrawing,
  type Model,
  type RoomElevationPanel,
  type Vec2,
} from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import { AUX, drawGuideLines, SELECT } from '../../render/overlay.ts';
import type { Session } from '../../session/session.ts';
import { drawElevationDims, elevationDims } from './elevation-dims.ts';
import type { RegionInput } from './region-input.ts';
import { selectedDivider, selectedParts, surfaceOf } from './part-actions.ts';

function dashed(ctx: CanvasRenderingContext2D, pts: readonly Vec2[], closed: boolean) {
  ctx.strokeStyle = AUX;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  if (closed) ctx.closePath();
  ctx.stroke();
  ctx.setLineDash([]);
}

function label(ctx: CanvasRenderingContext2D, at: Vec2, text: string) {
  ctx.fillStyle = AUX;
  ctx.font = '12px sans-serif';
  ctx.fillText(text, at.x + 10, at.y - 8);
}

const snapText = (input: RegionInput) => [input.at?.u?.label, input.at?.v?.label].filter(Boolean).join(' × ');

/** Čára nástroje Dělit přes obálku cíle a vzdálenosti od levého / spodního okraje dílu. */
function divideLine(ctx: CanvasRenderingContext2D, input: RegionInput, scr: (u: number, w: number) => Vec2) {
  const b = input.divideBox;
  const at = input.at;
  if (!b || !at) return;
  const v = input.dir === 'v';
  const q = input.dividePoint ?? at.point;
  const pos = v ? Math.min(b.u1, Math.max(b.u0, q.x)) : Math.min(b.v1, Math.max(b.v0, q.y));
  dashed(ctx, v ? [scr(pos, b.v0), scr(pos, b.v1)] : [scr(b.u0, pos), scr(b.u1, pos)], false);
  const d = Math.round(v ? pos - b.u0 : pos - b.v0);
  const rest = Math.round(v ? b.u1 - pos : b.v1 - pos);
  const where = input.shift ? 'celá plocha' : 'díl';
  const typed = input.size.any
    ? input.size.label([v ? 'Od levého okraje' : 'Od spodního okraje'])
    : snapText(input);
  const text = [typed, `${d} | ${rest} mm (${where})`].filter(Boolean).join(' · ');
  label(ctx, v ? scr(pos, b.v1) : scr(b.u1, pos), text);
}

/** Vodítka přes plochu v přichycených osách (standard 2.5). */
function snapGuides(ctx: CanvasRenderingContext2D, v: Viewport, input: RegionInput) {
  const { panel: p, at } = input;
  if (!p || !at) return;
  const line = (a: Vec2, b: Vec2) => [toDrawing(p, a), toDrawing(p, b)] as const;
  drawGuideLines(ctx, (q) => v.toScreen(q), [
    ...(at.u ? [line({ x: at.point.x, y: p.box.v0 }, { x: at.point.x, y: p.box.v1 })] : []),
    ...(at.v ? [line({ x: p.box.u0, y: at.point.y }, { x: p.box.u1, y: at.point.y })] : []),
  ]);
}

function drawing(ctx: CanvasRenderingContext2D, v: Viewport, input: RegionInput) {
  const p: RoomElevationPanel | null = input.panel;
  const at = input.at;
  if (!p || !at) return;
  const scr = (u: number, w: number) => v.toScreen(toDrawing(p, { x: u, y: w }));
  const r = input.rect;
  if (r || input.tah.moved) snapGuides(ctx, v, input);
  if (r) {
    const [u0, u1] = [Math.min(r.a.x, r.b.x), Math.max(r.a.x, r.b.x)];
    const [v0, v1] = [Math.min(r.a.y, r.b.y), Math.max(r.a.y, r.b.y)];
    dashed(ctx, [scr(u0, v0), scr(u1, v0), scr(u1, v1), scr(u0, v1)], true);
    const size = `${Math.round(u1 - u0)} × ${Math.round(v1 - v0)} mm`;
    label(
      ctx,
      scr(r.b.x, r.b.y),
      [input.size.any ? input.size.label(['Šířka', 'Výška']) : snapText(input), size]
        .filter(Boolean)
        .join(' · '),
    );
    return;
  }
  if (input.drawing === 'divide') return divideLine(ctx, input, scr);
  const t = snapText(input);
  if (t) label(ctx, scr(at.point.x, at.point.y), t);
}

let memo: { model: Model; key: string; hit: ReturnType<typeof elevationDividerById> } | null = null;

/** Vybraná čára z mezipaměti (přepočet panelů jen po změně modelu nebo výběru, ne při pohybu myši). */
function dividerHit(model: Model, id: string, surface: string, divider: string) {
  const key = `${id}|${surface}|${divider}`;
  if (memo?.model !== model || memo.key !== key)
    memo = { model, key, hit: elevationDividerById(model, id, surface, divider) };
  return memo.hit;
}

/** Vybraná dělicí čára: silněji (kóty kreslí elevation-dims.ts). */
function dividerHighlight(ctx: CanvasRenderingContext2D, v: Viewport, s: Session, model: Model, id: string) {
  const sel = selectedDivider(s);
  const hit = sel && dividerHit(model, id, surfaceOf(sel.face), sel.divider);
  if (!hit) return;
  const { panel: p, boundary: l } = hit;
  const scr = (u: number, w: number) => v.toScreen(toDrawing(p, { x: u, y: w }));
  const [a, b] = [scr(l.p.x, l.p.y), scr(l.q.x, l.q.y)];
  ctx.strokeStyle = SELECT;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}

/** Šikmá čára: položený úsek čárkovaně, značka a popisek přichycení, tracker délka / úhel u kurzoru. */
function freeLine(ctx: CanvasRenderingContext2D, v: Viewport, input: RegionInput) {
  const f = input.free;
  const cur = f.cur;
  if (!cur) return;
  const c = v.toScreen(cur);
  const pr = f.preview;
  if (pr) dashed(ctx, [v.toScreen(pr.a), v.toScreen(pr.b)], false);
  ctx.strokeStyle = AUX;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(c.x - 4, c.y - 4, 8, 8);
  if (f.snapLabel) label(ctx, c, f.snapLabel);
  const fields = f.tracker();
  if (!fields) return;
  ctx.font = '12px sans-serif';
  fields.forEach((x, i) => {
    const text = `${x.label} ${x.value}`;
    const w = ctx.measureText(text).width + 8;
    const y = c.y + 24 + i * 18;
    ctx.fillStyle = x.active ? '#e8f0ff' : '#ffffff';
    ctx.fillRect(c.x + 28, y - 13, w, 17);
    ctx.strokeStyle = AUX;
    ctx.strokeRect(c.x + 28, y - 13, w, 17);
    ctx.fillStyle = '#222';
    ctx.fillText(text, c.x + 32, y);
  });
}

/** Překreslí pomocnou kresbu dělení nad výkresem. */
export function drawRegionOverlay(
  ctx: CanvasRenderingContext2D,
  v: Viewport,
  s: Session,
  model: Model,
  id: string,
  input: RegionInput,
) {
  const sel = selectedParts(s);
  if (sel) {
    const surface = surfaceOf(sel.face);
    ctx.strokeStyle = SELECT;
    ctx.lineWidth = 2;
    for (const x of elevationParts(model, id, true)) {
      if (!sel.ids.includes(x.part.id) || x.surface !== surface) continue;
      for (const ring of x.rings) {
        ctx.beginPath();
        ring.forEach((q, i) => {
          const p = v.toScreen(q);
          if (i) ctx.lineTo(p.x, p.y);
          else ctx.moveTo(p.x, p.y);
        });
        ctx.closePath();
        ctx.stroke();
      }
    }
  }
  dividerHighlight(ctx, v, s, model, id);
  // Při kreslení a tahu má kóty kurzor, dočasné kóty výběru by se s nimi pletly.
  if (!input.drawing && !input.active) drawElevationDims(ctx, v, elevationDims(s, model, id));
  if (input.freeOn) return freeLine(ctx, v, input);
  if (input.drawing || input.active) drawing(ctx, v, input);
}
