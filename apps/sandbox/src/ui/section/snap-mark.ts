// Značka přichycení v okně řezu (čtvereček s popisem jako v půdorysu, jinak křížek) a dosah přichycení.
// Vyčleněno ze section-beam.ts (velikost souborů, základ 33).
import type { SectionSnapResult, Vec2 } from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import { AUX } from '../../render/overlay.ts';
import type { RenderContext } from '../../render/primitives.ts';

export const SNAP_PX = 10;

/** Značka bodu: čtvereček s popisem přichycení (jako v půdorysu), jinak malý křížek. */
export function drawSnapMark(r: RenderContext, v: Viewport, at: Vec2, snap: SectionSnapResult | null) {
  const p = v.toScreen(at);
  const ctx = r.ctx;
  ctx.strokeStyle = AUX;
  ctx.lineWidth = 1.5;
  if (snap?.snapped) {
    ctx.strokeRect(p.x - 5, p.y - 5, 10, 10);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = AUX;
    ctx.fillText(snap.label, p.x + 10, p.y - 10);
    return;
  }
  ctx.beginPath();
  ctx.moveTo(p.x - 6, p.y);
  ctx.lineTo(p.x + 6, p.y);
  ctx.moveTo(p.x, p.y - 6);
  ctx.lineTo(p.x, p.y + 6);
  ctx.stroke();
}
