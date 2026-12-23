// Základ ve službě přesunu, kopie, otočení a zrcadlení. Pas pod stěnou jde za stěnou; posunutý sám se od ní
// odsadí kolmo (odsazení osy, ruční úprava – návrh základů 3.4), podél stěny se nehne. Samostatný pas se
// posouvá celý. Kopie se stěnou dostane vztah ke kopii stěny, kopie bez stěny je samostatná.
import { fail } from '../commands/types.ts';
import { detachedFooting } from '../footing/detach.ts';
import { shiftedFooting } from '../footing/shift.ts';
import { solvedFooting, type FootingSolved } from '../footing/foundation.ts';
import type { Footing, FoundationRelation } from '../footing/types.ts';
import { translatePath } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { mapPath, type Shaper, type Similarity } from './similar.ts';
import type { CopyMaps, Mover, Vec3 } from './types.ts';

const solvedOf = (m: Model, id: Id): FootingSolved =>
  solvedFooting(m, id) ?? fail('not-found', `Základ ${id} neexistuje nebo nemá stěnu`);

const put = (m: Model, list: readonly Footing[]): Model => ({
  ...m,
  footings: { ...m.footings, ...Object.fromEntries(list.map((f) => [f.id, f])) },
});

/** Kopie: pod kopií stěny, nebo samostatná na místě `place`. */
function copied(
  m: Model,
  ids: readonly Id[],
  count: number,
  place: (f: Footing, i: number) => Footing,
  newId: () => Id,
  maps: CopyMaps,
) {
  const created: Footing[] = [];
  const relations: Record<Id, FoundationRelation> = {};
  for (let i = 0; i < count; i++)
    for (const id of ids) {
      const s = solvedOf(m, id);
      const hostId = s.wall ? maps[i]?.get(s.wall.id) : undefined;
      const base = hostId ? s.footing : place(detachedFooting(s), i);
      const f = { ...base, id: newId() };
      created.push(f);
      maps[i]?.set(id, f.id);
      if (hostId) {
        const rel = newId();
        relations[rel] = { id: rel, kind: 'foundation', footingId: f.id, hostId };
      }
    }
  const model = { ...put(m, created), relations: { ...m.relations, ...relations } };
  return { model, created: created.map((f) => f.id) };
}

/** Shodnost na samostatný pas; zrcadlení přehodí i vnější stranu čáry. */
const mapped = (f: Footing, t: Similarity): Footing => {
  const g = onLine(f, (p) => mapPath(t, p));
  if (!t.mirrored || g.place.on !== 'line') return g;
  const { outward = 1, ...place } = g.place;
  return { ...g, place: outward > 0 ? { ...place, outward: -1 } : place };
};

const onLine = (
  f: Footing,
  map: (p: Extract<Footing['place'], { on: 'line' }>['path']) => typeof p,
): Footing => (f.place.on === 'line' ? { ...f, place: { ...f.place, path: map(f.place.path) } } : f);

export const footingMover: Mover = {
  key: 'footingIds',
  label: 'základy',
  move: (m, ids, v, _ctx, sel) =>
    put(
      m,
      ids.map((id) => {
        const s = solvedOf(m, id);
        return s.wall && sel.wallIds?.includes(s.wall.id) ? s.footing : shiftedFooting(s, v);
      }),
    ),
  copy: (m, ids, vs, ctx, maps) =>
    copied(m, ids, vs.length, (f, i) => onLine(f, (p) => translatePath(p, vs[i] as Vec3)), ctx.newId, maps),
  grips(m, id) {
    const s = solvedFooting(m, id);
    const top = s ? s.range.top - s.floor : 0;
    return s ? [s.axis.start, s.axis.end].map((p) => ({ ...p, z: top })) : [];
  },
};

export const footingShaper: Shaper = {
  key: 'footingIds',
  // Pas pod stěnou se otočí s ní; sám otočit nejde (drží směr stěny).
  transform: (m, ids, t: Similarity) =>
    put(
      m,
      ids.map((id) => mapped(solvedOf(m, id).footing, t)),
    ),
  copy: (m, ids, ts, ctx, maps) =>
    copied(m, ids, ts.length, (f, i) => mapped(f, ts[i] as Similarity), ctx.newId, maps),
};
