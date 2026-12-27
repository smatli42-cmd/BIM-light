// Hrana podhledu nástrojem Výběr (návrh podhledů P4, maketa): u vybraného podhledu klik na čáru mezi výškami, do
// kaslíku nebo těsně u stěny otevře v panelu její stránku; druhý klik na tutéž hranici vezme jen úsek pod kurzorem.
import {
  isPair,
  runAt,
  runLine,
  runMiddle,
  solvedCeiling,
  upperKey,
  type CeilingSolved,
  type Vec2,
} from '@bim-light/core';
import { edgesOn, openEdge, openEdgeOf, pickedRuns } from '../../../session/ceiling-edge.ts';
import type { EdgePick } from '../../../session/selection.ts';
import type { Session } from '../../../session/session.ts';
import type { Overlay } from '../../types.ts';

/** Jak daleko od čáry klik hranu ještě chytí (px, maketa 13 px široký pruh). */
export const REACH = 6.5;

/** Hrana nebo ukončení u stěny pod bodem. */
export function edgeAt(s: Session, solved: CeilingSolved, p: Vec2): EdgePick | null {
  if (!edgesOn()) return null;
  const run = runAt(s.model, solved, p, s.viewport.px(REACH));
  if (!run) return null;
  const { ceiling } = solved;
  if (run.wall) {
    const { wallId, side } = run.wall;
    const [use, more] = ceiling.wallEdges ?? [];
    return { ceilingId: ceiling.id, kind: 'wall', wallId, side, all: !more && use?.wallId === null };
  }
  if (run.place === 'wall') return null;
  const pair = { a: run.levelId, b: upperKey(ceiling.id, run.upper) };
  const open = openEdgeOf(s, ceiling);
  const again = open?.kind === 'edge' && isPair(open, pair.a, pair.b);
  const special = ceiling.edges?.some(
    (u) => u.at && isPair(u, pair.a, pair.b) && u.edgeTypeId === run.type.id,
  );
  return { ceilingId: ceiling.id, kind: 'edge', ...pair, at: runMiddle(run), one: again || !!special };
}

/** Otevřená hrana jediného vybraného podhledu. */
function openPick(s: Session) {
  const solved = solvedCeiling(s.model, s.selection.sole('ceilingIds') ?? '');
  const pick = solved && openEdgeOf(s, solved.ceiling);
  return solved && pick ? { solved, pick } : null;
}

export function closeEdge(s: Session): boolean {
  const open = !!openPick(s);
  if (open) openEdge(s, null);
  return open;
}

/** Úseky, kterých se stránka týká, jsou v půdorysu zvýrazněné. */
export function withOpenEdge(s: Session, o: Overlay): Overlay {
  const x = openPick(s);
  if (!x) return o;
  const strong = pickedRuns(s, x.solved, x.pick).map(runLine);
  return { ...o, strong: [...(o.strong ?? []), ...strong] };
}
