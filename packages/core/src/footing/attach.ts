// Vrácení samostatného základu pod hostitele (Jde se stěnou / Jde se sloupkem): u patky sloupek nad ní, u pasu
// stěna bez základu, která leží nad středem osy pasu a jde s ním stejným směrem (příčka napojená do T by jinak byla
// blíž než stěna, od které je pas odsazený).
import type { Beam } from '../beam/types.ts';
import { cross, dist, nearestOnPath, pathLength, pointAt } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { stationAt } from '../opening/along.ts';
import { allWalls } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';
import type { FootingSolved } from './foundation.ts';
import { isPost, padExtent, postFoot } from './pads.ts';
import { footingBase, footingUnder } from './resolve.ts';

/** Jak daleko od osy pasu smí nosná vrstva stěny ležet (mm). */
const REACH = 600;
/** Největší odchylka směru stěny od osy pasu (sinus úhlu, asi 15°). */
const SLANT = 0.26;

/** Sloupky podlaží v hlavním modelu bez vlastního základu. */
export const loosePosts = (m: Model, storeyId: string): Beam[] =>
  Object.values(m.elements).filter(
    (e): e is Beam =>
      e.category === 'beam' &&
      isPost(e) &&
      e.storeyId === storeyId &&
      e.variant.kind === 'main' &&
      e.status !== 'demolished' &&
      !footingUnder(m, e.id),
  );

/** Sloupek nad patkou: nejbližší jejímu středu, nejdál půl patky od něj. */
export function postOver(m: Model, s: FootingSolved): Beam | null {
  const pad = s.pad;
  if (!pad) return null;
  const { width, length } = padExtent(pad);
  const near = loosePosts(m, s.footing.storeyId)
    .map((b) => ({ b, d: dist(postFoot(m, b).at, pad.at) }))
    .filter((x) => x.d <= Math.max(width, length) / 2)
    .sort((a, b) => a.d - b.d);
  return near[0]?.b ?? null;
}

/** Stěna nad samostatným pasem. */
export function candidateUnderAxis(m: Model, s: FootingSolved): Wall | null {
  const mid = pointAt(s.axis, 0.5);
  const along = stationAt(s.axis, pathLength(s.axis) / 2).tangent;
  const host = { ...s.footing, place: { on: 'host' as const } };
  const near = allWalls(m)
    .filter((w) => w.storeyId === s.footing.storeyId && w.variant.kind === 'main' && !footingUnder(m, w.id))
    .flatMap((w) => {
      const base = footingBase(m, host, w);
      if (!base) return [];
      const near = nearestOnPath(base.path, mid);
      const dir = stationAt(base.path, near.t * pathLength(base.path)).tangent;
      return Math.abs(cross(dir, along)) < SLANT ? [{ w, d: near.distance }] : [];
    })
    .filter((x) => x.d <= REACH)
    .sort((a, b) => a.d - b.d);
  return near[0]?.w ?? null;
}
