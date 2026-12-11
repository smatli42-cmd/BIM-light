// Vlastní kóty v pohledech editoru skříně (připomínka uživatele 2026-12-11 / 4): uložené kóty pohledu
// (vybraná modře) a náhled rozdělané kóty nástroje Kóta (body a gumová čára ke kurzoru).
import { userDims, type Cabinet, type CabinetDimView, type Model, type Vec2 } from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import { SELECT } from '../../render/overlay.ts';
import { dimToolPoints, pickedDimOf } from '../../session/cabinet-dim-tool.ts';
import { dimStyle, paintDim, type DimLabel } from './front-overlay.ts';

export function paintUserDims(
  ctx: CanvasRenderingContext2D,
  v: Viewport,
  m: Model,
  c: Cabinet,
  view: CabinetDimView,
  hover: Vec2 | null,
): DimLabel[] {
  const pick = pickedDimOf(c.id);
  const labels = userDims(m, c, view).map((d) => {
    dimStyle(ctx, d.target.kind === 'user' && d.target.id === pick ? SELECT : undefined);
    return paintDim(ctx, v, d);
  });
  const pts = [...dimToolPoints(c.id, view), ...(hover ? [hover] : [])].map((p) => v.toScreen(p));
  ctx.strokeStyle = SELECT;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.stroke();
  for (const p of pts) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
    ctx.stroke();
  }
  return labels;
}
