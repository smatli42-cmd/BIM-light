// Pas při rozdělení a sloučení stěn (návrh 3.4): jeden pas na jednu stěnu. Rozdělená stěna = dva pasy se
// stejnými hodnotami, sloučená = jeden (pas druhé stěny zanikne, nebo přejde na sloučenou, když ta žádný nemá).
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { omitIds } from '../model/update.ts';
import { footingUnder, foundationRelations } from './resolve.ts';
import type { Footing, FootingManual } from './types.ts';

/** Ruční přesah zůstane jen na konci, který část po rozdělení opravdu má. */
function withEnds(f: Footing, keep: 0 | 1): Footing {
  const ends = f.manual?.ends;
  if (!ends) return f;
  const { ends: _e, ...rest } = f.manual;
  const own = ends[keep];
  const manual: FootingManual = {
    ...rest,
    ...(own !== null && { ends: keep === 0 ? ([own, null] as const) : ([null, own] as const) }),
  };
  if (Object.keys(manual).length) return { ...f, manual };
  const { manual: _m, ...plain } = f;
  return plain;
}

export function splitFooting(m: Model, wallId: Id, newWallId: Id, newId: () => Id): Model {
  const f = footingUnder(m, wallId);
  if (!f) return m;
  const { mark: _m, ...second } = withEnds(f, 1);
  const copy: Footing = { ...second, id: newId() };
  const rel = newId();
  return {
    ...m,
    footings: { ...m.footings, [f.id]: withEnds(f, 0), [copy.id]: copy },
    relations: {
      ...m.relations,
      [rel]: { id: rel, kind: 'foundation', footingId: copy.id, hostId: newWallId },
    },
  };
}

export function mergedFooting(m: Model, goneId: Id, mergedId: Id): Model {
  const rel = foundationRelations(m).find((r) => r.hostId === goneId);
  if (!rel) return m;
  if (!footingUnder(m, mergedId))
    return { ...m, relations: { ...m.relations, [rel.id]: { ...rel, hostId: mergedId } } };
  return {
    ...m,
    footings: omitIds(m.footings, [rel.footingId]),
    relations: omitIds(m.relations, [rel.id]),
  };
}
