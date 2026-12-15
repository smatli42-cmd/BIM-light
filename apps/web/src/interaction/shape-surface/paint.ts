// Kresba plochy malých 2D tvarů (pomůcka editoru, netiskne se): podklad slabě čárkovaně, tvary podle role
// (obrys silně, zakrytá čárkovaně, výplň šedě), vybraný tvar s úchopy vrcholů, kóty s číslem, bod vložení,
// náhled kreslení, značka přichycení a vodítka stejnou funkcí jako v půdorysu (standard 2.11).
import { pathPoints, segmentsPoints, shapeSegments, type DraftPath, type Vec2 } from '@bim-light/core';
import { AUX, AUX_LIGHT, SELECT, drawGuideLines, drawSnapMarker } from '../../render/overlay.ts';
import { snapLabel } from '../tools/wall-chain.ts';
import { dimLine, dimPlacement } from './pick.ts';
import type { ShapeSurface } from './surface.ts';
import type { ShapeDim, ShapeItem } from './types.ts';

type Ctx = CanvasRenderingContext2D;
const INK = '#1d232b';
const WIDTH: Readonly<Record<ShapeItem['role'], number>> = {
  outline: 2,
  hole: 2,
  inner: 1,
  hidden: 1,
  fill: 1,
};

function trace(ctx: Ctx, pts: readonly Vec2[], closed: boolean) {
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  if (closed) ctx.closePath();
}

function drawPath(ctx: Ctx, f: ShapeSurface, path: DraftPath, fill: string | null) {
  trace(
    ctx,
    pathPoints(path).map((p) => f.v.toScreen(p)),
    path.closed,
  );
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  ctx.stroke();
}

function drawItems(ctx: Ctx, f: ShapeSurface) {
  const items = f.doc().items();
  items.forEach((it, i) => {
    const g = f.grip;
    const path =
      g && g.v.item === i
        ? { ...it.path, points: it.path.points.map((p, k) => (k === g.v.index ? g.at : p)) }
        : it.path;
    ctx.setLineDash(it.role === 'hidden' ? [6, 4] : []);
    ctx.lineWidth = WIDTH[it.role];
    ctx.strokeStyle = i === f.selected ? SELECT : INK;
    drawPath(ctx, f, path, it.role === 'fill' ? 'rgba(90,100,110,0.25)' : null);
  });
  ctx.setLineDash([]);
  const sel = items[f.selected];
  if (!sel || f.tool !== 'select') return;
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = SELECT;
  ctx.lineWidth = 1.5;
  for (const p of sel.path.points) {
    const q = f.v.toScreen(p);
    ctx.fillRect(q.x - 4, q.y - 4, 8, 8);
    ctx.strokeRect(q.x - 4, q.y - 4, 8, 8);
  }
}

function drawDim(ctx: Ctx, f: ShapeSurface, d: ShapeDim, selected: boolean) {
  const [a, b] = dimLine(d).map((p) => f.v.toScreen(p)) as [Vec2, Vec2];
  ctx.strokeStyle = selected ? SELECT : AUX;
  ctx.fillStyle = ctx.strokeStyle;
  ctx.lineWidth = 1;
  // Vynášecí čáry od bodů ke kótovací čáře, kótovací čára s šikmými značkami.
  for (const [p, q] of [
    [f.v.toScreen(d.a), a],
    [f.v.toScreen(d.b), b],
  ] as const) {
    trace(ctx, [p, q], false);
    ctx.stroke();
    trace(
      ctx,
      [
        { x: q.x - 4, y: q.y + 4 },
        { x: q.x + 4, y: q.y - 4 },
      ],
      false,
    );
    ctx.stroke();
  }
  trace(ctx, [a, b], false);
  ctx.stroke();
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const text = String(Math.round(d.value * 10) / 10).replace('.', ',');
  if (d.dir === 'x') ctx.fillText(text, m.x, m.y - 4);
  else {
    ctx.save();
    ctx.translate(m.x - 4, m.y);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText(text, 0, 0);
    ctx.restore();
  }
}

function drawOrigin(ctx: Ctx, f: ShapeSurface) {
  const o = f.doc().origin?.();
  if (!o) return;
  const p = f.v.toScreen(o);
  ctx.strokeStyle = '#c62828';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 6, 0, 2 * Math.PI);
  ctx.moveTo(p.x - 10, p.y);
  ctx.lineTo(p.x + 10, p.y);
  ctx.moveTo(p.x, p.y - 10);
  ctx.lineTo(p.x, p.y + 10);
  ctx.stroke();
}

function drawTool(ctx: Ctx, f: ShapeSurface) {
  ctx.strokeStyle = AUX;
  ctx.lineWidth = 1.5;
  const sh = f.engine?.previewShape();
  if (sh) {
    trace(
      ctx,
      segmentsPoints(shapeSegments(sh)).map((p) => f.v.toScreen(p)),
      false,
    );
    ctx.stroke();
  }
  for (const p of [...(f.engine?.points ?? []), ...f.dimPicks.map((x) => x.at)]) {
    const q = f.v.toScreen(p);
    ctx.strokeRect(q.x - 3, q.y - 3, 6, 6);
  }
  const [a, b] = f.dimPicks;
  const cur = f.cursor?.at;
  if (a && b && cur) {
    const { dir, offset } = dimPlacement(a.at, b.at, cur);
    const at = (dir === 'x' ? a.at.y : a.at.x) + offset;
    const value = Math.abs(b.at[dir] - a.at[dir]);
    drawDim(ctx, f, { id: '', a: a.at, b: b.at, dir, at, value }, false);
  }
}

/** Celá plocha: podklad, tvary, kóty, bod vložení, nástroj a přichycení. */
export function paintSurface(ctx: Ctx, f: ShapeSurface) {
  ctx.clearRect(0, 0, f.v.width, f.v.height);
  ctx.strokeStyle = AUX_LIGHT;
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 4]);
  for (const ring of f.doc().underlay())
    drawPath(ctx, f, { points: ring, bulges: ring.map(() => 0), closed: true }, null);
  ctx.setLineDash([]);
  drawItems(ctx, f);
  for (const d of f.doc().dims?.() ?? []) drawDim(ctx, f, d, d.id === f.selectedDim);
  drawOrigin(ctx, f);
  drawTool(ctx, f);
  const sn = f.snapRes;
  const at = f.grip?.at ?? f.engine?.cur ?? f.cursor?.at;
  if (sn) drawGuideLines(ctx, (p) => f.v.toScreen(p), sn.guides);
  if (sn?.snap && at)
    drawSnapMarker(ctx, f.v.toScreen(f.grip?.at ?? f.engine?.cur ?? sn.point), snapLabel(sn));
}
