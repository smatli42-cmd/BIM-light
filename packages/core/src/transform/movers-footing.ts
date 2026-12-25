// Základ ve službě přesunu, kopie, otočení a zrcadlení. Pas pod stěnou jde za stěnou, patka za sloupkem; posunutý
// sám se od nich odsadí (pas jen kolmo, ruční úprava – návrh základů 3.4). Samostatný základ se posouvá celý.
// Kopie s hostitelem dostane vztah ke kopii hostitele, kopie bez něj je samostatná.
import { fail } from '../commands/types.ts';
import { freeMark } from '../footing/along.ts';
import { detachedFooting } from '../footing/detach.ts';
import { footingUnder } from '../footing/resolve.ts';
import { padOnPost, shiftedFooting } from '../footing/shift.ts';
import { hostIdOf, solvedFooting, type FootingSolved } from '../footing/foundation.ts';
import { padDir } from '../footing/pads.ts';
import type { Footing, FootingOpening, FoundationRelation } from '../footing/types.ts';
import { add, translatePath, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { mapDir, mapPath, mapPt, type Shaper, type Similarity } from './similar.ts';
import type { CopyMaps, Mover, Vec3 } from './types.ts';

const solvedOf = (m: Model, id: Id): FootingSolved =>
  solvedFooting(m, id) ?? fail('not-found', `Základ ${id} neexistuje nebo nemá stěnu`);

const put = (m: Model, list: readonly Footing[]): Model => ({
  ...m,
  footings: { ...m.footings, ...Object.fromEntries(list.map((f) => [f.id, f])) },
});

/** Odskoky a prostupy kopie jsou nové: prostup má v IFC vlastní GlobalId a v projektu vlastní označení. */
function withNewIds(f: Footing, newId: () => Id, others: readonly Footing[]): Footing {
  const openings: FootingOpening[] = [];
  for (const o of f.openings ?? [])
    openings.push({ ...o, id: newId(), mark: freeMark([...others, { ...f, openings }]) });
  return {
    ...f,
    ...(f.steps && { steps: f.steps.map((x) => ({ ...x, id: newId() })) }),
    ...(openings.length && { openings }),
    ...(f.foldedSections && { foldedSections: f.foldedSections.map((x) => ({ ...x, id: newId() })) }),
  };
}

/** Kopie: pod kopií hostitele, nebo samostatná na místě `place`. */
function copied(
  m: Model,
  ids: readonly Id[],
  count: number,
  place: (f: Footing, i: number) => Footing,
  newId: () => Id,
  maps: CopyMaps,
  hosted: (m: Model, s: FootingSolved, hostId: Id, i: number) => Footing = (_m, s) => s.footing,
) {
  const created: Footing[] = [];
  const known = Object.values(m.footings);
  const relations: Record<Id, FoundationRelation> = {};
  for (let i = 0; i < count; i++)
    for (const id of ids) {
      const s = solvedOf(m, id);
      const host = hostIdOf(s);
      const hostId = host ? maps[i]?.get(host) : undefined;
      const base = hostId ? hosted(m, s, hostId, i) : place(detachedFooting(m, s), i);
      const f = withNewIds({ ...base, id: newId() }, newId, [...known, ...created]);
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

/** Natočená patka: směr šířky se převede shodností. */
function turnedPad(f: Footing, t: Similarity): Footing {
  if (f.place.on !== 'point') return f;
  const { at, angle } = f.place;
  const d = mapDir(t, padDir(angle));
  const deg = (Math.atan2(d.y, d.x) * 180) / Math.PI;
  return { ...f, place: { on: 'point', at: mapPt(t, at), angle: Math.round(deg * 1e6) / 1e6 + 0 } };
}

/** Zrcadlený sloupek má průřez natočený opačně, odsazení a natočení patky se proto přepočtou na zrcadlový obraz. */
function mirroredPad(m: Model, s: FootingSolved, hostId: Id, t: Similarity): Footing {
  const post = m.elements[hostId];
  if (!t.mirrored || !s.pad || post?.category !== 'beam') return s.footing;
  return padOnPost(m, s.footing, post, mapPt(t, s.pad.at), mapDir(t, padDir(s.pad.angle)));
}

/** Patky pod zrcadlenými sloupky; `before` = model před zrcadlením. */
export function withMirroredPads(before: Model, m: Model, postIds: readonly Id[], t: Similarity): Model {
  if (!t.mirrored) return m;
  const moved = postIds.flatMap((id) => {
    const f = footingUnder(before, id);
    const s = f && solvedFooting(before, f.id);
    return s?.pad ? [mirroredPad(m, s, id, t)] : [];
  });
  return moved.length ? put(m, moved) : m;
}

/** Ručně posunuté poznámky základu se otočí a zrcadlí s ním. */
function turnedNotes(f: Footing, t: Similarity): Footing {
  const turn = <T extends { readonly noteOffset?: Vec2 }>(x: T): T =>
    x.noteOffset ? { ...x, noteOffset: mapDir(t, x.noteOffset) } : x;
  return {
    ...turn(f),
    ...(f.steps && { steps: f.steps.map(turn) }),
    ...(f.openings && { openings: f.openings.map(turn) }),
  };
}

/** Pasy pod otočenými a zrcadlenými stěnami; vybraný pas si poznámky otočí sám. */
export function withTurnedNotes(
  m: Model,
  wallIds: readonly Id[],
  t: Similarity,
  sel: readonly Id[] = [],
): Model {
  const list = wallIds.flatMap((id) => footingUnder(m, id) ?? []).filter((f) => !sel.includes(f.id));
  return list.length
    ? put(
        m,
        list.map((f) => turnedNotes(f, t)),
      )
    : m;
}

/** Shodnost na samostatný základ; zrcadlení přehodí i vnější stranu čáry. */
const mapped = (was: Footing, t: Similarity): Footing => {
  const f = turnedNotes(was, t);
  if (f.place.on === 'point') return turnedPad(f, t);
  const g = onLine(f, (p) => mapPath(t, p));
  if (!t.mirrored || g.place.on !== 'line') return g;
  const { outward = 1, ...place } = g.place;
  return { ...g, place: outward > 0 ? { ...place, outward: -1 } : place };
};

const onLine = (
  f: Footing,
  map: (p: Extract<Footing['place'], { on: 'line' }>['path']) => typeof p,
): Footing => (f.place.on === 'line' ? { ...f, place: { ...f.place, path: map(f.place.path) } } : f);

const moved = (f: Footing, v: Vec2): Footing =>
  f.place.on === 'point'
    ? { ...f, place: { ...f.place, at: add(f.place.at, v) } }
    : onLine(f, (p) => translatePath(p, v));

export const footingMover: Mover = {
  key: 'footingIds',
  label: 'základy',
  move: (m, ids, v, _ctx, sel) =>
    put(
      m,
      ids.map((id) => {
        const s = solvedOf(m, id);
        const host = hostIdOf(s);
        const along = !!host && [...(sel.wallIds ?? []), ...(sel.beamIds ?? [])].includes(host);
        return along ? s.footing : shiftedFooting(m, s, v);
      }),
    ),
  copy: (m, ids, vs, ctx, maps) =>
    copied(m, ids, vs.length, (f, i) => moved(f, vs[i] as Vec3), ctx.newId, maps),
  grips(m, id) {
    const s = solvedFooting(m, id);
    const top = s ? s.range.top - s.floor : 0;
    return s ? [s.axis.start, s.axis.end].map((p) => ({ ...p, z: top })) : [];
  },
};

export const footingShaper: Shaper = {
  key: 'footingIds',
  // Pas pod stěnou a patka pod sloupkem se otočí s ním; pas sám otočit nejde (drží směr stěny).
  transform: (m, ids, t: Similarity) =>
    put(
      m,
      ids.map((id) => mapped(solvedOf(m, id).footing, t)),
    ),
  copy: (m, ids, ts, ctx, maps) =>
    copied(
      m,
      ids,
      ts.length,
      (f, i) => mapped(f, ts[i] as Similarity),
      ctx.newId,
      maps,
      (now, s, host, i) => turnedNotes(mirroredPad(now, s, host, ts[i] as Similarity), ts[i] as Similarity),
    ),
};
