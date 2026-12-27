// Otevřená hrana vybraného podhledu (návrh podhledů P4): stránka tvaru hrany nebo ukončení u stěny v panelu. Stav
// rozhraní mimo model; tvar zapisují jen příkazy ceiling.setEdge a ceiling.setWallEdge.
import {
  ceilingRuns,
  dist,
  isPair,
  solvedCeiling,
  upperKey,
  type AnyEdgeKind,
  type Ceiling,
  type CeilingEdgeType,
  type CeilingEdgeUse,
  type CeilingSolved,
  type EdgeRun,
  type EdgeSummary,
  type Id,
  type Vec2,
} from '@bim-light/core';
import { setCeilingTab } from './ceiling-tab.ts';
import type { EdgePick } from './selection.ts';
import type { Session } from './session.ts';

export { edgesOn } from './ceiling-flags.ts';

export function openEdge(s: Session, pick: EdgePick | null) {
  s.selection.edge = pick;
  if (pick) s.changed();
  else setCeilingTab(s, 'add');
}

/** Otevřená hrana jediného vybraného podhledu; null i když hrana mezitím zmizela (Zpět, srovnané výšky). */
export function openEdgeOf(s: Session, c: Ceiling): EdgePick | null {
  const pick = s.selection.edge;
  const solved = pick?.ceilingId === c.id ? solvedCeiling(s.model, c.id) : undefined;
  return pick && solved && pickedRuns(s, solved, pick).length ? pick : null;
}

const near = (r: EdgeRun, p: Vec2) =>
  Math.min(...r.edges.flatMap((e) => [dist(e.a, p), dist(e.b, p), distMid(e, p)]));
const distMid = (e: { a: Vec2; b: Vec2 }, p: Vec2) => {
  const l = dist(e.a, e.b) || 1;
  const t = Math.max(
    0,
    Math.min(1, ((p.x - e.a.x) * (e.b.x - e.a.x) + (p.y - e.a.y) * (e.b.y - e.a.y)) / l ** 2),
  );
  return dist(p, { x: e.a.x + (e.b.x - e.a.x) * t, y: e.a.y + (e.b.y - e.a.y) * t });
};

/** Úseky, kterých se stránka týká; prázdné = hrana mezitím zmizela. */
export function pickedRuns(s: Session, solved: CeilingSolved, pick: EdgePick): readonly EdgeRun[] {
  const all = ceilingRuns(s.model, solved);
  if (pick.kind === 'wall')
    return all.filter((r) => r.wall?.wallId === pick.wallId && r.wall.side === pick.side);
  const pair = all.filter(
    (r) => r.place === 'edge' && !r.wall && isPair(pick, r.levelId, upperKey(solved.ceiling.id, r.upper)),
  );
  const at = pick.one ? pick.at : null;
  if (!at) return pair;
  return [...pair].sort((p, q) => near(p, at) - near(q, at)).slice(0, 1);
}

/** Druh, který má celá hranice uložený; úseky s výjimkou ho nemění. */
export function wholeType(c: Ceiling, pick: EdgePick, runs: readonly EdgeRun[]): CeilingEdgeType | null {
  const types = runs.map((r) => r.type);
  if (pick.kind === 'wall') return types[0] ?? null;
  const use = c.edges?.find((u) => !u.at && isPair(u, pick.a, pick.b));
  return types.find((t) => t.id === (use?.edgeTypeId ?? 'straight')) ?? types[0] ?? null;
}

/** Stránka řádku ze seznamu hran: řádek výjimky otevře rovnou svůj úsek. */
export function rowPick(c: Ceiling, e: EdgeSummary): EdgePick {
  const [a, b] = e.pair;
  const use = c.edges?.find((u) => !u.at && isPair(u, a, b));
  const one = (use?.edgeTypeId ?? 'straight') !== e.type.id;
  const at = e.runs[0]?.at ?? null;
  return { ceilingId: c.id, kind: 'edge', a, b, at, one };
}

/** Dá otevřené hraně tvar (klíč tvaru, nebo id druhu z projektu). */
export function setEdge(s: Session, pick: EdgePick, edge: AnyEdgeKind | Id): boolean {
  const { ceilingId } = pick;
  if (pick.kind === 'wall') {
    // Volba všech stěn se mění celá; jinak jen tahle stěna.
    const at = pick.all ? {} : { wallId: pick.wallId, side: pick.side };
    return s.run('ceiling.setWallEdge', { ceilingId, ...at, edge }).ok;
  }
  const at = pick.one && pick.at ? { at: pick.at } : {};
  return s.run('ceiling.setEdge', { ceilingId, a: pick.a, b: pick.b, edge, ...at }).ok;
}

/** Vrátí hranu na rovné čelo, stěnu na zatmelení. */
export const plainEdge = (s: Session, pick: EdgePick): boolean =>
  setEdge(s, pick, pick.kind === 'wall' ? 'fixed' : 'straight');

/** Celá hranice s novým druhem: úseky s jiným tvarem si ho nechají. */
function keepRuns(s: Session, pick: EdgePick, was: Id, before: readonly CeilingEdgeUse[]): boolean {
  if (pick.kind === 'wall' || pick.one) return true;
  return before
    .filter((u) => u.at && isPair(u, pick.a, pick.b) && u.edgeTypeId !== was)
    .every(
      ({ a, b, at, edgeTypeId }) =>
        s.run('ceiling.setEdge', { ceilingId: pick.ceilingId, a, b, at, edge: edgeTypeId }).ok,
    );
}

/** Vlastní míra jen tady: hrana (nebo všechny kolem úrovně `around`) dostane kopii druhu, jeden krok Zpět. */
export function ownEdgeType(s: Session, pick: EdgePick, type: CeilingEdgeType, around?: Id) {
  const { ceilingId } = pick;
  const before = s.model.ceilings[ceilingId]?.edges ?? [];
  const put = (edge: Id) =>
    around
      ? s.run('ceiling.setEdge', { ceilingId, a: around, edge }).ok
      : setEdge(s, pick, edge) && keepRuns(s, pick, type.id, before);
  const mark = s.editor.mark();
  const r = s.run('ceilingEdgeType.duplicate', { edgeTypeId: type.id });
  const id = r.ok ? r.created[0] : undefined;
  if (!id || !put(id)) s.editor.rollback(mark);
  else s.editor.squash(mark, 'Vlastní míry hrany');
  s.changed();
}
