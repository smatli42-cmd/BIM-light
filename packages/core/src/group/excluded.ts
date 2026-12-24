// Vyloučené prvky instancí skupin (skupiny-rozbor 8, Revit Exclude / Restore): prvek zůstane v modelu a ve
// skupině (propojené instance ho mají dál), jen se v této instanci nekreslí, nevybírá a nepočítá do výkazů
// ani IFC. Otvor ve vyloučené stěně je vyloučený s ní. Napojení stěn se počítají z celého modelu.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { omitIds } from '../model/update.ts';

const cache = new WeakMap<object, ReadonlySet<Id>>();

/** Všechna vyloučená id (prvky a otvory ve vyloučených stěnách). */
export function excludedIds(m: Model): ReadonlySet<Id> {
  const hit = cache.get(m.groups);
  if (hit) return hit;
  const set = new Set<Id>();
  for (const g of Object.values(m.groups)) for (const id of g.excluded ?? []) set.add(id);
  cache.set(m.groups, set);
  return set;
}

export const hasExcluded = (m: Model): boolean => excludedIds(m).size > 0;

/** Je prvek (nebo hostitel otvoru) vyloučený z instance skupiny? */
export function isExcluded(m: Model, id: Id): boolean {
  const set = excludedIds(m);
  if (!set.size) return false;
  return set.has(id) || set.has(m.openings[id]?.hostId ?? '');
}

const without = <T extends { id: Id }>(rec: Readonly<Record<Id, T>>, out: (x: T) => boolean): Id[] =>
  Object.values(rec).flatMap((x) => (out(x) ? [x.id] : []));

/**
 * Model bez vyloučených otvorů, místností a vybavení, ale se všemi stěnami, deskami, střechami a trámy: tvar
 * sousedů vyloučeného prvku (napojení, obrys místnosti) zůstane jako ve výkrese (IFC, výkazy). Které prvky se
 * zapíšou, rozhodne volající přes `isExcluded`.
 */
export function withoutExcludedParts(m: Model): Model {
  const set = excludedIds(m);
  if (!set.size) return m;
  const gone = (id: Id) => set.has(id);
  const ops = Object.values(m.openings).filter((o) => set.has(o.id) || set.has(o.hostId));
  return {
    ...m,
    openings: omitIds(
      m.openings,
      ops.map((o) => o.id),
    ),
    rooms: omitIds(m.rooms, set),
    electroElements: omitIds(m.electroElements, set),
    cabinets: omitIds(m.cabinets, set),
    worktops: omitIds(m.worktops, set),
    items: omitIds(m.items, set),
    // Střešní okno nebo vpust ve vyloučené střeše je vyloučené s ní; otvor přes víc desek zůstane, dokud jedna zbývá.
    slabOpenings: omitIds(m.slabOpenings, [
      ...set,
      ...without(m.slabOpenings, (o) => !!o.hostIds.length && o.hostIds.every(gone)),
    ]),
    drains: omitIds(
      m.drains,
      without(m.drains, (d) => gone(d.hostId)),
    ),
  };
}
