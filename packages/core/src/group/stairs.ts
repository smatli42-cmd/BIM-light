// Schodiště jako člen skupiny (revize 08-1): zábradlí, které je jen na schodištích skupiny, a otvor ve stropě,
// který schodiště vyřízlo, patří schodišti (jako otvor své stěně) – samy členy nejsou, jdou a mažou se s ním.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { omitIds } from '../model/update.ts';
import { followRailings } from '../railing/follow.ts';
import type { Railing } from '../railing/types.ts';
import { leafMembers } from './members.ts';
import { dropOrphanStairHoles, isStairHole } from '../stair/follow.ts';

/** Zábradlí, jejichž všechny úseky vedou po daných schodištích. */
export function railingsOnStairs(m: Model, stairIds: ReadonlySet<Id>): Railing[] {
  if (!stairIds.size) return [];
  return Object.values(m.railings).filter(
    (r) => r.segments.length > 0 && r.segments.every((s) => s.kind === 'stair' && stairIds.has(s.stairId)),
  );
}

/** Schodiště mezi zadanými prvky, i uvnitř zadaných skupin. */
export const stairsAmong = (m: Model, ids: readonly Id[]): Set<Id> =>
  new Set(ids.flatMap((id) => (m.groups[id] ? leafMembers(m, id) : [id])).filter((id) => m.stairs[id]));

/** Id zábradlí a otvorů ve stropě, které patří daným schodištím. */
export function ownedByStairs(m: Model, stairIds: ReadonlySet<Id>): Set<Id> {
  const out = new Set(railingsOnStairs(m, stairIds).map((r) => r.id));
  if (!stairIds.size) return out;
  for (const o of Object.values(m.slabOpenings))
    if (isStairHole(o) && stairIds.has(o.generator?.generatorId ?? '')) out.add(o.id);
  return out;
}

/** Schodiště a desky, na kterých úseky zábradlí leží (volná čára hostitele nemá). */
export const railingHosts = (m: Model, id: Id): Id[] =>
  (m.railings[id]?.segments ?? []).flatMap((s) =>
    s.kind === 'stair' ? [s.stairId] : s.kind === 'slab-edge' ? [s.slabId] : [],
  );

/** Smaže schodiště, jejich zábradlí a odemčené otvory ve stropě (zamčený otvor zůstane jako běžný otvor). */
export function deleteStairs(m: Model, ids: readonly Id[]): Model {
  if (!ids.length) return m;
  const gone = { ...m, stairs: omitIds(m.stairs, ids) };
  return dropOrphanStairHoles(followRailings(m, gone));
}
