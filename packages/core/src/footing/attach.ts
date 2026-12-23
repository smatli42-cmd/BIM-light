// Vrácení samostatného pasu pod stěnu (Jde se stěnou): nosná stěna bez základu, která leží nad středem osy pasu.
import { nearestOnPath, pointAt } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { allWalls } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';
import type { FootingSolved } from './foundation.ts';
import { footingBase, footingUnder } from './resolve.ts';

/** Jak daleko od osy pasu smí nosná vrstva stěny ležet (mm). */
const REACH = 600;

export function candidateUnderAxis(m: Model, s: FootingSolved): Wall | null {
  const mid = pointAt(s.axis, 0.5);
  const host = { ...s.footing, place: { on: 'host' as const } };
  const near = allWalls(m)
    .filter((w) => w.storeyId === s.footing.storeyId && w.variant.kind === 'main' && !footingUnder(m, w.id))
    .flatMap((w) => {
      const base = footingBase(m, host, w);
      return base ? [{ w, d: nearestOnPath(base.path, mid).distance }] : [];
    })
    .filter((x) => x.d <= REACH)
    .sort((a, b) => a.d - b.d);
  return near[0]?.w ?? null;
}
