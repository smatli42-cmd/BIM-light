// Strana kaslíku zvýrazněná s polem v panelu: v půdorysu její hrana, v řezu čelo nebo dno na jeho místě.
import { sectionFrame, toFrame, type Section, type Vec2, type Vec3 } from '@bim-light/core';
import type { Viewport } from '../canvas/viewport.ts';
import { hotRings } from '../session/box-side.ts';
import type { Session } from '../session/session.ts';
import { SELECT } from './overlay.ts';

function draw(ctx: CanvasRenderingContext2D, v: Viewport, rings: readonly (readonly Vec2[])[]) {
  if (!rings.length) return;
  ctx.save();
  ctx.strokeStyle = ctx.fillStyle = SELECT;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  for (const ring of rings) {
    ctx.beginPath();
    ring.map((p) => v.toScreen(p)).forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
    ctx.closePath();
    ctx.globalAlpha = 0.22;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.stroke();
  }
  ctx.restore();
}

export const drawHotSidePlan = (ctx: CanvasRenderingContext2D, s: Session) =>
  draw(ctx, s.viewport, hotRings(s));

/** Obrysy strany v souřadnicích řezu (u, výška). */
export function hotInSection(s: Session, section: Section): Vec2[][] {
  const rings: Vec3[][] = hotRings(s);
  if (!rings.length) return [];
  const f = sectionFrame({ points: section.points, direction: section.direction, depth: null });
  return rings.map((r) => r.map((p) => ({ x: toFrame(f, p).u, y: p.z })));
}

export function drawHotSideSection(ctx: CanvasRenderingContext2D, v: Viewport, s: Session, id: string) {
  const section = s.model.sections[id];
  if (section) draw(ctx, v, hotInSection(s, section));
}
