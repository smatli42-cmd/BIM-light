// Pomocná kresba ploch přes zóny v okně výkresu obkladu (jen obrazovka): vybraná plocha obrysem výběru,
// při kreslení čárkovaný obdélník nebo svislá čára dělení s popiskem přichycení a rozměry.
import { elevationRegions, toDrawing, type Model, type RoomElevationPanel, type Vec2 } from '@bim-light/core';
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
  if (input.drawing === 'split') {
    dashed(ctx, [scr(at.point.x, p.box.v0), scr(at.point.x, p.box.v1)], false);
    const fromEnd = Math.round(Math.min(at.point.x - p.box.u0, p.box.u1 - at.point.x));
    label(ctx, scr(at.point.x, p.box.v1), [at.u?.label, `${fromEnd} mm od rohu`].filter(Boolean).join(' · '));
    return;
  }
  const t = snapText(input);
  if (t) label(ctx, scr(at.point.x, at.point.y), t);
}

/** Překreslí pomocnou kresbu ploch nad výkresem. */
export function drawRegionOverlay(
  ctx: CanvasRenderingContext2D,
  v: Viewport,
  s: Session,
  model: Model,
  id: string,
  input: RegionInput,
) {
  const f = s.selection.face;
  if (f?.region)
    for (const r of elevationRegions(model, id)) {
      if (r.region.id !== f.region || r.wallId !== f.wallId || r.side !== f.side) continue;
      const a = v.toScreen({ x: r.x0, y: r.y1 });
      const b = v.toScreen({ x: r.x1, y: r.y0 });
      ctx.strokeStyle = SELECT;
      ctx.lineWidth = 2;
      ctx.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
    }
  if (input.drawing || input.active) drawing(ctx, v, input);
}
