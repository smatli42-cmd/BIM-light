// Vlastní kóty v pohledech editoru skříně (připomínka uživatele 2026-12-11 / 4): uložené řetězové kóty
// pohledu (vybraná modře s úchopy bodů) a náhled rozdělaného řetězu nástroje Kóta (od dvou bodů s kótovací
// čárou v místě kurzoru).
import {
  chainHorizontal,
  userDimGeometry,
  userDims,
  type Cabinet,
  type CabinetDimView,
  type EditorDim,
  type Model,
  type Vec2,
} from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import { SELECT } from '../../render/overlay.ts';
import { dimToolPoints, pickedDimOf } from '../../session/cabinet-dim-tool.ts';
import { dimStyle, paintDim, type DimLabel } from './front-overlay.ts';

/** Úseky řetězu v kresbě pohledu s kótovací čárou v `at`. */
function chain(pts: readonly Vec2[], o: Vec2): EditorDim[] {
  const h = chainHorizontal(pts);
  const along = (p: Vec2) => (h ? p.x : p.y);
  const order = [...pts].sort((p, q) => along(p) - along(q));
  return order.slice(1).map((b, i) => ({
    a: order[i] as Vec2,
    b,
    dir: h ? 'h' : 'v',
    at: h ? o.y : o.x,
    value: Math.round(along(b) - along(order[i] as Vec2)),
    target: { kind: 'user', id: '' },
  }));
}

function circle(ctx: CanvasRenderingContext2D, p: Vec2, r: number) {
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.stroke();
}

/** Rozdělaný řetěz: body, od dvou bodů úseky s čárou u kurzoru, jinak gumová čára ke kurzoru. */
function paintDraft(ctx: CanvasRenderingContext2D, v: Viewport, pts: readonly Vec2[], hover: Vec2 | null) {
  dimStyle(ctx, SELECT);
  if (pts.length >= 2 && hover) chain(pts, hover).forEach((d) => paintDim(ctx, v, d));
  const line = [...pts, ...(hover && pts.length < 2 ? [hover] : [])].map((p) => v.toScreen(p));
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  line.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  if (pts.length < 2) ctx.stroke();
  for (const p of line) circle(ctx, p, 3.5);
}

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
  const picked = c.dims?.find((d) => d.id === pick && d.view === view);
  if (picked) {
    dimStyle(ctx, SELECT);
    for (const p of userDimGeometry(m, c, picked).pts) circle(ctx, v.toScreen(p), 5);
  }
  paintDraft(ctx, v, dimToolPoints(c.id, view), hover);
  return labels;
}
