// Které kóty výkres podhledů má (P6): řetěz odstupů úrovní, pásu a kaslíků od stěn a k němu celkový rozměr, pro každý
// podhled vodorovně i svisle. Dvojice stran je zároveň klíč, podle kterého se pozná smazaná kóta.
import { ceilingFrame, ceilingPartBox, sideAt, WHOLE_PART } from '../ceiling/dim-edges.ts';
import { solvedCeilings, type CeilingSolved } from '../ceiling/solve.ts';
import { BASE_LEVEL } from '../ceiling/types.ts';
import { isOutlineRef, type Dimension, type OutlineRef } from '../dimension/types.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';

/** Vodorovné kóty (strany vlevo a vpravo), nebo svislé (dole a nahoře). */
export type Axis = 'x' | 'y';

export interface DimPair {
  readonly key: string;
  readonly s: CeilingSolved;
  readonly axis: Axis;
  readonly refs: readonly [OutlineRef, OutlineRef];
  /** Polohy stran ve směru místnosti (mm), menší první. */
  readonly from: number;
  readonly to: number;
  readonly total: boolean;
  /** Krajní kóta řetězu: krátké číslo smí ven. */
  readonly end: 'first' | 'last' | null;
}

interface Stop {
  readonly at: number;
  readonly ref: OutlineRef;
}

/** Bližší strany splývají (mm). */
const SAME = 1;

const keyOf = (a: OutlineRef, b: OutlineRef): string =>
  [a.ownerId, `${a.boardId}:${a.edge}`, `${b.boardId}:${b.edge}`].join('|');

/** Klíč kóty podhledu; ostatní kóty ho nemají. */
export function pairKey(d: Dimension): string | null {
  if (d.kind !== 'linear') return null;
  const [a, b] = d.refs;
  return isOutlineRef(a) && isOutlineRef(b) && a.outline === 'ceiling' && b.outline === 'ceiling'
    ? keyOf(a, b)
    : null;
}

function stops(s: CeilingSolved, axis: Axis): Stop[] {
  const shown = new Set(s.regions.filter((r) => r.polygons.length).map((r) => r.levelId));
  const parts = [
    WHOLE_PART,
    BASE_LEVEL,
    ...s.levels.flatMap((l) => (l.level && shown.has(l.id) ? [l.id] : [])),
  ];
  const out: Stop[] = [];
  for (const boardId of parts) {
    const b = ceilingPartBox(s, boardId);
    if (!b) continue;
    for (const edge of axis === 'x' ? [0, 1] : [2, 3]) {
      const at = sideAt(b, edge);
      if (out.some((o) => Math.abs(o.at - at) < SAME)) continue;
      out.push({ at, ref: { outline: 'ceiling', ownerId: s.ceiling.id, boardId, edge } });
    }
  }
  return out.sort((p, q) => p.at - q.at);
}

function chain(s: CeilingSolved, axis: Axis): DimPair[] {
  const list = stops(s, axis);
  const pair = (a: Stop, b: Stop, total: boolean, end: DimPair['end']): DimPair => ({
    ...{ key: keyOf(a.ref, b.ref), s, axis, refs: [a.ref, b.ref], from: a.at, to: b.at, total, end },
  });
  const n = list.length - 1;
  const steps = list
    .slice(1)
    .map((b, i) => pair(list[i] as Stop, b, false, i === 0 ? 'first' : i === n - 1 ? 'last' : null));
  const [first, last] = [list[0], list.at(-1)];
  return n > 1 && first && last ? [...steps, pair(first, last, true, null)] : steps;
}

/** Podhledy na výkrese podlaží: hlavní model, od největšího. */
export const sheetCeilings = (m: Model, storeyId: Id): CeilingSolved[] =>
  solvedCeilings(m).filter(
    (s) => s.ceiling.storeyId === storeyId && s.ceiling.variant.kind === 'main' && s.plan.length > 0,
  );

const area = (s: CeilingSolved) => {
  const { whole: w } = ceilingFrame(s);
  return (w.x1 - w.x0) * (w.y1 - w.y0);
};

/** Podhled, kterým na výkrese vede řez: půdorysně největší. */
export const mainCeiling = (m: Model, storeyId: Id): CeilingSolved | null =>
  sheetCeilings(m, storeyId).reduce<CeilingSolved | null>((a, s) => (a && area(a) >= area(s) ? a : s), null);

export const dimPairs = (m: Model, storeyId: Id): DimPair[] =>
  sheetCeilings(m, storeyId).flatMap((s) => [...chain(s, 'x'), ...chain(s, 'y')]);
