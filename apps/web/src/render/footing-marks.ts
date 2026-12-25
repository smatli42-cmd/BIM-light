// Červené značky kontroly v půdorysu základů (maketa K1): stěna nebo sloupek bez základu či vedle něj čerchovaně
// s lehkou výplní, mělký pas a patka plnou čarou; číslo = pořadí varování v info boxu. Prvky rozhraní, netisknou se.
import {
  bearingSpan,
  foundation,
  mergedOutline,
  offsetPath,
  postFoot,
  solvedFooting,
  stripEdges,
  stripPoint,
  tessellate,
  type CheckIssue,
  type FootingStep,
  type Model,
  type Vec2,
} from '@bim-light/core';
import { issueMarks, type IssueMark } from '../session/check-issues.ts';
import type { Session } from '../session/session.ts';
import { uiPx } from '../session/ui-scale.ts';
import { hoveredAlong } from '../session/footing-along.ts';
import { poly, SELECT, WARN, type Ctx } from './overlay.ts';

/** Nosná vrstva stěny nebo průřez sloupku v půdorysu. */
function hostBand(m: Model, id: string): readonly Vec2[] {
  const w = m.elements[id];
  if (w?.category === 'beam') return postFoot(m, w).outline;
  if (w?.category !== 'wall') return [];
  const { inner, outer } = bearingSpan(m, w);
  return [...tessellate(offsetPath(w.path, inner)), ...[...tessellate(offsetPath(w.path, outer))].reverse()];
}

/** Co se obtáhne: u mělké spáry pas, jinak stěna, které se varování týká. */
function outlineOf(m: Model, i: CheckIssue): readonly Vec2[] {
  if (i.kind === 'footingShallow')
    return mergedOutline(solvedFooting(m, i.wallIds[0] ?? '')?.bodies ?? [])[0]?.outer ?? [];
  return hostBand(m, i.wallIds.at(-1) ?? '');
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
  // Patka je malá: červená musí překrýt celé pero obrysu (0,70), jinak zanikne.
  const pad = !!solvedFooting(s.model, issue.wallIds[0] ?? '')?.pad;
  ctx.lineWidth = hot || pad ? 3.5 : 1.8;
  ctx.stroke();
  ctx.setLineDash([]);
}

/** Číslo leží na stěně nebo pasu; patku a sloupek by zakrylo, proto je vedle nich vpravo. */
function numberAt(s: Session, i: CheckIssue): Vec2 {
  const at = s.viewport.toScreen(i.at);
  const small = i.wallIds.some(
    (id) => s.model.elements[id]?.category === 'beam' || solvedFooting(s.model, id)?.pad,
  );
  if (!small) return at;
  const right = Math.max(at.x, ...outlineOf(s.model, i).map((p) => s.viewport.toScreen(p).x));
  return { x: right + uiPx(16), y: at.y };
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

/** Odskok nebo prostup pod myší v info boxu či v rozvinutém pasu: zvýrazní se i v půdorysu (maketa N5). */
export function drawHoveredAlong(ctx: Ctx, s: Session, w: Pick<Session, 'view' | 'viewport'> = s) {
  const id = hoveredAlong(s);
  if (!id || w.view.kind !== 'foundation') return;
  ctx.save();
  ctx.strokeStyle = SELECT;
  ctx.lineWidth = 4;
  for (const f of foundation(s.model)) {
    const i = f.footing.steps ? f.segments.findIndex((x) => x.from === stepAt(f.footing.steps, id)) : -1;
    const [lo, hi] = stripEdges(f);
    const at = f.segments[i]?.from;
    const line = at === undefined || i < 1 ? null : [stripPoint(f, at, lo), stripPoint(f, at, hi)];
    const plan = f.openings.find((o) => o.opening.id === id)?.plan;
    if (line) poly(ctx, w.viewport, line, false);
    else if (plan) poly(ctx, w.viewport, plan);
    else continue;
    ctx.stroke();
  }
  ctx.restore();
}
const stepAt = (steps: readonly FootingStep[] | undefined, id: string) => steps?.find((x) => x.id === id)?.at;

export function drawIssueMarks(ctx: Ctx, s: Session) {
  const marks = issueMarks(s);
  if (!marks.length) return;
  ctx.save();
  ctx.strokeStyle = WARN;
  ctx.fillStyle = WARN;
  for (const m of marks) drawMark(ctx, s, m);
  for (const m of marks) drawNumber(ctx, numberAt(s, m.issue), m.no);
  ctx.restore();
}
