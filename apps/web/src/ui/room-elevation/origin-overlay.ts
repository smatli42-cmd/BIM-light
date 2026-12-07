// Úchyty počátku spárořezu v okně výkresu obkladu (jen obrazovka, ne výkres; krok B 2026-12-07): modrý
// kroužek s křížem v každém počátku (vidět i v hrubé podrobnosti, velikost v px), při tažení nebo výběru
// bodu vodítka přes panel v přichycených osách a popisek „osa otvoru × hrana zóny · 1 250 / 100 od rohu“.
import {
  elevationOrigins,
  toDrawing,
  type Model,
  type OriginMove,
  type RoomElevationPanel,
} from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import { AUX } from '../../render/overlay.ts';
import type { OriginInput } from './origin-input.ts';

const R = 6;

function grip(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = AUX;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, R, 0, 2 * Math.PI);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - R - 4, y);
  ctx.lineTo(x + R + 4, y);
  ctx.moveTo(x, y - R - 4);
  ctx.lineTo(x, y + R + 4);
  ctx.stroke();
}

/** Popisek přesunu: důvody přichycení a poloha od levého dolního rohu plochy (mm). */
export function originLabel(m: OriginMove, u0: number, v0: number): string {
  const why = [m.snapped.u?.label, m.snapped.v?.label].filter(Boolean).join(' × ');
  const pos = `${Math.round(m.snapped.point.x - u0)} / ${Math.round(m.snapped.point.y - v0)} od rohu`;
  return why ? `${why} · ${pos}` : pos;
}

/** Vodítka přes panel v přichycených osách (čárkovaně) a úchyt v novém počátku. */
function guides(ctx: CanvasRenderingContext2D, v: Viewport, m: OriginMove, p: RoomElevationPanel) {
  const at = v.toScreen(m.at);
  const a = v.toScreen(toDrawing(p, { x: p.box.u0, y: p.box.v0 }));
  const b = v.toScreen(toDrawing(p, { x: p.box.u1, y: p.box.v1 }));
  ctx.strokeStyle = AUX;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  if (m.snapped.u) {
    ctx.moveTo(at.x, a.y);
    ctx.lineTo(at.x, b.y);
  }
  if (m.snapped.v) {
    ctx.moveTo(a.x, at.y);
    ctx.lineTo(b.x, at.y);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  grip(ctx, at.x, at.y);
}

/** Překreslí úchyty počátků a vodítko přesunu nad výkresem. */
export function drawOriginOverlay(
  ctx: CanvasRenderingContext2D,
  v: Viewport,
  model: Model,
  id: string,
  input: OriginInput,
) {
  const m = input.shown;
  const panel = input.shownPanel;
  if (!m || !panel) {
    for (const o of elevationOrigins(model, id)) {
      const at = v.toScreen(o.at);
      grip(ctx, at.x, at.y);
    }
    return;
  }
  guides(ctx, v, m, panel);
  const label = originLabel(m, panel.box.u0, panel.box.v0);
  const at = v.toScreen(m.at);
  ctx.fillStyle = AUX;
  ctx.font = '12px sans-serif';
  ctx.fillText(label, at.x + 12, at.y - 10);
}
