// Červené značky kontroly v půdorysu základů (maketa K1): stěna bez pasu nebo vedle pasu čerchovaně s lehkou výplní,
// mělký pas plnou čarou; číslo = pořadí varování v info boxu. Prvky rozhraní, netisknou se.
import {
  bearingSpan,
  offsetPath,
  solvedFooting,
  tessellate,
  type CheckIssue,
  type Model,
  type Vec2,
} from '@bim-light/core';
import { issueMarks, type IssueMark } from '../session/check-issues.ts';
import type { Session } from '../session/session.ts';
import { uiPx } from '../session/ui-scale.ts';
import { poly, WARN, type Ctx } from './overlay.ts';

/** Nosná vrstva stěny v půdorysu. */
function wallBand(m: Model, id: string): Vec2[] {
  const w = m.elements[id];
  if (w?.category !== 'wall') return [];
  const { inner, outer } = bearingSpan(m, w);
  return [...tessellate(offsetPath(w.path, inner)), ...[...tessellate(offsetPath(w.path, outer))].reverse()];
}

/** Co se obtáhne: u mělké spáry pas, jinak stěna, které se varování týká. */
function outlineOf(m: Model, i: CheckIssue): readonly Vec2[] {
  if (i.kind === 'footingShallow')
    return solvedFooting(m, i.wallIds[0] ?? '')?.bodies.at(-1)?.shape[0]?.outer ?? [];
  return wallBand(m, i.wallIds.at(-1) ?? '');
}

function drawMark(ctx: Ctx, s: Session, { issue, hot }: IssueMark) {
  const ring = outlineOf(s.model, issue);
  if (!ring.length) return;
  poly(ctx, s.viewport, ring);
  if (issue.kind !== 'footingShallow' || hot) {
    ctx.globalAlpha = hot ? 0.28 : 0.1;
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.setLineDash(issue.kind === 'footingShallow' ? [] : [9, 3, 2, 3]);
  ctx.lineWidth = hot ? 3 : 1.8;
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawNumber(ctx: Ctx, at: Vec2, no: number) {
  ctx.beginPath();
  ctx.arc(at.x, at.y, uiPx(10), 0, 2 * Math.PI);
  ctx.fill();
  ctx.save();
  ctx.fillStyle = '#fff';
  ctx.font = `700 ${uiPx(13)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(no), at.x, at.y + 0.5);
  ctx.restore();
}

export function drawIssueMarks(ctx: Ctx, s: Session) {
  const marks = issueMarks(s);
  if (!marks.length) return;
  ctx.save();
  ctx.strokeStyle = WARN;
  ctx.fillStyle = WARN;
  for (const m of marks) drawMark(ctx, s, m);
  for (const m of marks) drawNumber(ctx, s.viewport.toScreen(m.issue.at), m.no);
  ctx.restore();
}
