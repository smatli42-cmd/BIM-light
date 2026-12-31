// Vlastní kóty v pohledech editoru skříně (připomínka uživatele 2026-12-11 / 4): uložené řetězové kóty
// pohledu (vybraná modře s úchopy bodů) a náhled rozdělaného řetězu nástroje Kóta (od dvou bodů s kótovací
// čárou v místě kurzoru).
import {
  chainHorizontal,
  dimAnchorLines,
  dimSegments,
  userDimGeometry,
  userDims,
  type Cabinet,
  type CabinetDimView,
  type EditorDim,
  type Model,
  type Vec2,
} from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import { AUX, SELECT, seg } from '../../render/overlay.ts';
import { dimToolPoints, pickedDimOf } from '../../session/cabinet-dim-tool.ts';
import { dimStyle, paintDim, type DimLabel } from './front-overlay.ts';
import { pickedBoardsOf } from '../../session/cabinet-board.ts';

/** Má úsek kóty konec u dílce? */
function endsAt(c: Cabinet, t: { id: string; segment?: number }, boardId: string) {
  const d = c.dims?.find((x) => x.id === t.id);
  const seg = d && t.segment !== undefined ? dimSegments(c, d)?.[t.segment] : undefined;
  return !!seg && [seg.from, seg.to].some((i) => d?.anchors?.[i]?.board === boardId);
}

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
  // Od prvního bodu jde kóta ke kurzoru i s číslem (pokyn uživatele 2026-12-31).
  const all = pts.length === 1 && hover ? [...pts, hover] : pts;
  if (all.length >= 2 && hover) chain(all, hover).forEach((d) => paintDim(ctx, v, d));
  const line = [...pts, ...(hover && pts.length < 2 ? [hover] : [])].map((p) => v.toScreen(p));
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  line.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  if (pts.length < 2) ctx.stroke();
  for (const p of line) circle(ctx, p, 3.5);
}

function paintAnchorLines(ctx: CanvasRenderingContext2D, v: Viewport, lines: readonly [Vec2, Vec2][]) {
  ctx.save();
  ctx.strokeStyle = AUX;
  ctx.lineWidth = 3;
  for (const [a, b] of lines) seg(ctx, v.toScreen(a), v.toScreen(b));
  ctx.restore();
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
  // Řídicí kóty (A1a): úseky s koncem u vybraného dílce mají číslo k přepsání – modře jako vybraná kóta.
  const drive = pickedBoardsOf(c.id);
  const driven = (d: EditorDim) =>
    drive.length === 1 && d.target.kind === 'user' && endsAt(c, d.target, drive[0] as string);
  const labels = userDims(m, c, view).map((d) => {
    dimStyle(ctx, (d.target.kind === 'user' && d.target.id === pick) || driven(d) ? SELECT : undefined);
    return paintDim(ctx, v, d);
  });
  const picked = c.dims?.find((d) => d.id === pick && d.view === view);
  if (picked) {
    dimStyle(ctx, SELECT);
    for (const p of userDimGeometry(m, c, picked).pts) circle(ctx, v.toScreen(p), 5);
    // Řídicí kóta (A1): hrany dílců a otvorů, ke kterým jsou body navázané.
    paintAnchorLines(ctx, v, dimAnchorLines(m, c, picked));
  }
  paintDraft(ctx, v, dimToolPoints(c.id, view), hover);
  return labels;
}
