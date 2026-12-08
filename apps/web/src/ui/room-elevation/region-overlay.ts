// Pomocná kresba dělení ploch v okně výkresu obkladu (jen obrazovka): vybrané díly obrysem výběru, při
// kreslení čárkovaný obdélník (Plocha) nebo čára nástroje Dělit přes cílový díl s popiskem přichycení.
import { elevationParts, toDrawing, type Model, type RoomElevationPanel, type Vec2 } from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import { AUX, SELECT } from '../../render/overlay.ts';
import type { Session } from '../../session/session.ts';
import type { RegionInput } from './region-input.ts';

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
  const pos = v ? Math.min(b.u1, Math.max(b.u0, at.point.x)) : Math.min(b.v1, Math.max(b.v0, at.point.y));
  dashed(ctx, v ? [scr(pos, b.v0), scr(pos, b.v1)] : [scr(b.u0, pos), scr(b.u1, pos)], false);
  const d = Math.round(v ? pos - b.u0 : pos - b.v0);
  const rest = Math.round(v ? b.u1 - pos : b.v1 - pos);
  const where = input.shift ? 'celá plocha' : 'díl';
  const text = [snapText(input), `${d} | ${rest} mm (${where})`].filter(Boolean).join(' · ');
  label(ctx, v ? scr(pos, b.v1) : scr(b.u1, pos), text);
}

function drawing(ctx: CanvasRenderingContext2D, v: Viewport, input: RegionInput) {
  const p: RoomElevationPanel | null = input.panel;
  const at = input.at;
  if (!p || !at) return;
  const scr = (u: number, w: number) => v.toScreen(toDrawing(p, { x: u, y: w }));
  const r = input.rect;
  if (r) {
    const [u0, u1] = [Math.min(r.a.x, r.b.x), Math.max(r.a.x, r.b.x)];
    const [v0, v1] = [Math.min(r.a.y, r.b.y), Math.max(r.a.y, r.b.y)];
    dashed(ctx, [scr(u0, v0), scr(u1, v0), scr(u1, v1), scr(u0, v1)], true);
    const size = `${Math.round(u1 - u0)} × ${Math.round(v1 - v0)} mm`;
    label(ctx, scr(r.b.x, r.b.y), [snapText(input), size].filter(Boolean).join(' · '));
    return;
  }
  if (input.drawing === 'divide') return divideLine(ctx, input, scr);
  const t = snapText(input);
  if (t) label(ctx, scr(at.point.x, at.point.y), t);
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
  const f = s.selection.face;
  if (f?.region) {
    const ids = [f.region, ...(f.parts ?? [])];
    ctx.strokeStyle = SELECT;
    ctx.lineWidth = 2;
    for (const x of elevationParts(model, id)) {
      if (!ids.includes(x.part.id) || x.wallId !== f.wallId || x.side !== f.side) continue;
      for (const r of x.rects) {
        const a = v.toScreen({ x: r.x0, y: r.y1 });
        const b = v.toScreen({ x: r.x1, y: r.y0 });
        ctx.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
      }
    }
  }
  if (input.drawing || input.active) drawing(ctx, v, input);
}
