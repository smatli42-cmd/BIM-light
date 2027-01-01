// Tvarovače prvků v hostiteli a anotací (otočení / zrcadlení shodností): otvor ve stěně (střed se zobrazí
// a promítne na stěnu pod ním, jako posun), otvor v desce, elektro prvek (volný: bod a natočení; na stěně
// po stěně), místnost, kóta (jde s kótovanými prvky; zrcadlení obrátí stranu délkové kóty), výšková kóta
// v půdorysu a řez (zrcadlení obrátí směr pohledu). Prvek, jehož hostitel se zobrazuje, jde s hostitelem.
import { coveringsForCopies } from '../covering/face-keys.ts';
import { mapLeader } from '../room/leader.ts';
import { dot, sub, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { putDimensions, putRooms, putSlabOpenings } from '../model/update.ts';
import { stationAt } from '../opening/along.ts';
import { mirroredSides, withTurnedTag } from '../opening/mirror.ts';
import { rehostOpenings } from '../opening/rehost.ts';
import { mirroredPlace } from '../roof/rehost.ts';
import { findRoof } from '../roof/queries.ts';
import type { SlabOpening } from '../slab-opening/types.ts';
import { copiedSlabOpening } from '../slab-opening/copy.ts';
import { putOpeningCopies, putSlabOpeningCopies } from '../window/tags.ts';
import { movedBy } from '../commands/opening/edit.ts';
import { assertOpenings, openingOf } from '../commands/opening/shared.ts';
import { slabOpeningOf } from '../commands/slab-opening/edit.ts';
import { checkOnWall, electroOf, putElectro } from '../commands/electro/shared.ts';
import { dimensionOf, wallOf } from '../commands/lookup.ts';
import { roomOf } from '../commands/room/room.ts';
import { putSection, sectionOf } from '../commands/section/section.ts';
import { fail } from '../commands/types.ts';
import { followsMovedRoom } from './movers-hosted.ts';
import { nextRoomNumber } from '../room/queries.ts';
import { carriedLevel, drawnLevel } from '../level-dim/anchor.ts';
import { copiedLevelRef, type PlanLevelDimension } from '../level-dim/plan.ts';
import { mirroredDim, mirrorOutlineDims } from '../dimension/outline-follow.ts';
import { isOutlineRef, type Dimension, type DimRef } from '../dimension/types.ts';
import type { ElectroElement } from '../electro/types.ts';
import type { Opening } from '../opening/types.ts';
import { followsWalls } from '../slab/edge-path.ts';
import type { Room } from '../room/types.ts';
import { mappedDim, ownerMoves, ownRows } from './movers-annot.ts';
import { mapAngle, mapDir, mapOutline, mapPt, wrapDeg, type Shaper, type Similarity } from './similar.ts';
import { has, type SelectionIds } from './types.ts';

const RAD = Math.PI / 180;

const freeOpenings = (m: Model, ids: readonly Id[], sel: SelectionIds) =>
  ids.filter((id) => !has(sel.wallIds, openingOf(m, id).hostId));

function shapedOpening(m: Model, o: Opening, t: Similarity): Opening {
  const c = stationAt(wallOf(m, o.hostId).path, o.offset + o.width / 2).point;
  const next = movedBy(m, o, sub(mapPt(t, c), c));
  const image = (v: Vec2) => mapDir(t, v);
  const [from, to] = [wallOf(m, o.hostId), wallOf(m, next.hostId)];
  const sided = t.mirrored
    ? mirroredSides(m, o, from, image, to, next.offset + next.width / 2)
    : withTurnedTag(o, image);
  const moved = { ...next, side: sided.side, ...(sided.fill && { fill: sided.fill }) };
  return Math.abs(t.z) < 1e-9 ? moved : { ...moved, sill: moved.sill + t.z };
}

export const openingShaper: Shaper = {
  key: 'openingIds',
  transform(model, ids, t, _ctx, sel) {
    const free = freeOpenings(model, ids, sel);
    const moved = free.map((id) => shapedOpening(model, openingOf(model, id), t));
    return assertOpenings(rehostOpenings(model, moved), free);
  },
  copy(model, ids, ts, ctx, maps, sel) {
    const free = freeOpenings(model, ids, sel);
    const copies = ts.flatMap((t, i) =>
      free.map((id) => {
        const c = { ...shapedOpening(model, openingOf(model, id), t), id: ctx.newId() };
        maps[i]?.set(id, c.id);
        return c;
      }),
    );
    const created = copies.map((o) => o.id);
    return { model: assertOpenings(putOpeningCopies(model, copies), created), created };
  },
};

/** Střešní okno v zrcadlené kopii střechy drží svou rovinu; její hrany jdou v kopii v opačném pořadí. */
function mirroredRoofPlace(m: Model, o: SlabOpening): Pick<SlabOpening, 'roofPlace'> {
  const p = o.roofPlace;
  const roof = p && findRoof(m, o.hostIds[0] ?? '');
  return roof ? { roofPlace: { ...p, ...mirroredPlace(roof, p.edge, p.s) } } : {};
}

export const slabOpeningShaper: Shaper = {
  key: 'slabOpeningIds',
  transform(model, ids, t, _ctx, sel) {
    const own = ids
      .map((id) => slabOpeningOf(model, id))
      .filter(
        (o) =>
          !o.hostIds.every((h) => has(sel.slabIds, h)) ||
          o.hostIds.some((h) => followsMovedRoom(model, h, sel)),
      )
      .map((o) => ({ ...o, outline: mapOutline(t, o.outline) }));
    const m = putSlabOpenings(model, own);
    return t.mirrored ? mirrorOutlineDims(m, new Set(own.map((o) => o.id))) : m;
  },
  copy(model, ids, ts, ctx, maps) {
    const copies = ts.flatMap((t, i) =>
      ids.map((id) => {
        const o = slabOpeningOf(model, id);
        const map = maps[i] as Map<Id, Id>;
        const hostIds = o.hostIds.map((h) => map.get(h) ?? h);
        const own = withTurnedTag(copiedSlabOpening(o, ctx.newId(), map), (v) => mapDir(t, v));
        const place = t.mirrored && map.has(o.hostIds[0] ?? '') ? mirroredRoofPlace(model, o) : {};
        const c = { ...own, ...place, hostIds, outline: mapOutline(t, o.outline) };
        map.set(id, c.id);
        return c;
      }),
    );
    return { model: putSlabOpeningCopies(model, copies), created: copies.map((o) => o.id) };
  },
};

function shapedElectro(m: Model, el: ElectroElement, t: Similarity, wallId?: Id): ElectroElement {
  const h = el.host;
  if (h.kind === 'free')
    return { ...el, host: { ...h, point: mapPt(t, h.point), angle: wrapDeg(mapAngle(t, h.angle)) } };
  if (wallId) return { ...el, host: { ...h, wallId } };
  const st = stationAt(wallOf(m, h.wallId).path, h.offset);
  const next = {
    ...el,
    host: { ...h, offset: h.offset + dot(sub(mapPt(t, st.point), st.point), st.tangent) },
  };
  checkOnWall(m, next);
  return next;
}

const hostWall = (el: ElectroElement) => (el.host.kind === 'wall' ? el.host.wallId : null);

export const electroShaper: Shaper = {
  key: 'electroIds',
  transform: (model, ids, t, _ctx, sel) =>
    putElectro(
      model,
      ids
        .map((id) => electroOf(model, id))
        .filter((el) => !has(sel.wallIds, hostWall(el) ?? ''))
        .map((el) => shapedElectro(model, el, t)),
    ),
  copy(model, ids, ts, ctx, maps) {
    const copies = ts.flatMap((t, i) =>
      ids.map((id) => {
        const el = electroOf(model, id);
        const w = hostWall(el);
        const c = { ...shapedElectro(model, el, t, w ? maps[i]?.get(w) : undefined), id: ctx.newId() };
        maps[i]?.set(id, c.id);
        return c;
      }),
    );
    return { model: putElectro(model, copies), created: copies.map((c) => c.id) };
  },
};

const shapedRoom = (r: Room, t: Similarity): Room => ({
  ...r,
  seed: mapPt(t, r.seed),
  ...(r.stampAt && { stampAt: mapPt(t, r.stampAt) }),
  ...(r.tagLeader && { tagLeader: mapLeader(r.tagLeader, (p) => mapPt(t, p)) }),
  ...(r.manualOutline && { manualOutline: mapOutline(t, r.manualOutline) }),
});

export const roomShaper: Shaper = {
  key: 'roomIds',
  transform: (model, ids, t) =>
    putRooms(
      model,
      ids.map((id) => shapedRoom(roomOf(model, id), t)),
    ),
  copy(model, ids, ts, ctx, maps) {
    let m = model;
    const created: Id[] = [];
    ts.forEach((t, i) =>
      ids.forEach((id) => {
        const r = roomOf(model, id);
        const c = {
          ...shapedRoom(r, t),
          id: ctx.newId(),
          number: nextRoomNumber(m, r.storeyId),
          ...(r.coverings && { coverings: coveringsForCopies(r.coverings, maps[i] ?? new Map()) }),
        };
        m = putRooms(m, [c]);
        maps[i]?.set(id, c.id);
        created.push(c.id);
      }),
    );
    return { model: m, created };
  },
};

/** Kótovací čára leží vůči kótovaným prvkům stejně; délková kóta (kolmo k líci) po zrcadlení na druhé straně. */
const shapedDim = (d: Dimension, t: Similarity): Dimension =>
  t.mirrored && d.kind === 'length' ? { ...d, offset: -d.offset } : d;

/** Kóta k rohu desky měří ve směru `dir` v osách půdorysu – otočí se s deskou, jinak by ukázala jiné číslo. */
function turnedDirs(d: Dimension, t: Similarity, moves: (ownerId: Id) => boolean): Dimension {
  if (d.kind !== 'linear') return d;
  const turned = (r: DimRef): DimRef =>
    isOutlineRef(r) && r.dir !== undefined && moves(r.ownerId)
      ? { ...r, dir: mapAngle(t, r.dir / RAD) * RAD }
      : r;
  return { ...d, refs: [turned(d.refs[0]), turned(d.refs[1])] };
}

/** Otočí se kótovaný prvek s výběrem? Deska, která drží stěny nebo místnost mimo výběr, stojí. */
function ownerTurns(m: Model, own: Id, sel: SelectionIds): boolean {
  const walls = new Set(sel.wallIds ?? []);
  const slabs = m.slabOpenings[own]?.hostIds ?? (m.elements[own]?.category === 'slab' ? [own] : []);
  const stands = (id: Id) => {
    const s = m.elements[id];
    return s?.category === 'slab' && followsWalls(s, walls) && !followsMovedRoom(m, id, sel);
  };
  return ownerMoves(m, own, sel) && !(slabs.length && slabs.every(stands));
}

export const dimensionShaper: Shaper = {
  key: 'dimensionIds',
  transform: (model, ids, t, _ctx, sel) =>
    putDimensions(
      model,
      ids.map((id) =>
        turnedDirs(shapedDim(dimensionOf(model, id), t), t, (own) => ownerTurns(model, own, sel)),
      ),
    ),
  copy(model, ids, ts, ctx, maps) {
    const copies = ts.flatMap((t, i) =>
      ownRows(
        ids.flatMap((id) => {
          const c = mappedDim(dimensionOf(model, id), maps[i] as Map<Id, Id>, ctx.newId());
          if (c) maps[i]?.set(id, c.id);
          // Kopie zrcadlené desky má obrys v opačném pořadí (revize 28-2).
          if (!c) return [];
          const shaped = shapedDim(t.mirrored ? mirroredDim(model, c, () => true) : c, t);
          return [turnedDirs(shaped, t, () => true)];
        }),
        ctx.newId,
      ),
    );
    return { model: putDimensions(model, copies), created: copies.map((d) => d.id) };
  },
};

const planDimOf = (m: Model, id: Id): PlanLevelDimension =>
  m.planLevelDims[id] ?? fail('not-found', `Výšková kóta ${id} neexistuje`);

const putLevels = (m: Model, ds: readonly PlanLevelDimension[]): Model => ({
  ...m,
  planLevelDims: { ...m.planLevelDims, ...Object.fromEntries(ds.map((d) => [d.id, d])) },
});

function shapedLevel(m: Model, d: PlanLevelDimension, t: Similarity, sel: SelectionIds): PlanLevelDimension {
  if (d.locked) fail('lock-violation', 'Výšková kóta je zamčená');
  return carriedLevel(m, d, (p) => mapPt(t, p), sel.wallIds);
}

export const planLevelDimShaper: Shaper = {
  key: 'planLevelDimIds',
  transform: (model, ids, t, _ctx, sel) =>
    putLevels(
      model,
      ids.map((id) => shapedLevel(model, planDimOf(model, id), t, sel)),
    ),
  copy(model, ids, ts, ctx, maps, sel) {
    const copies = ts.flatMap((t, i) =>
      ids.map((id) => {
        const d = { ...drawnLevel(model, planDimOf(model, id)), locked: false };
        const moved = shapedLevel(model, d, t, sel);
        const c = { ...moved, id: ctx.newId(), ref: copiedLevelRef(model, moved, moved.storeyId, maps[i]) };
        maps[i]?.set(id, c.id);
        return c;
      }),
    );
    return { model: putLevels(model, copies), created: copies.map((d) => d.id) };
  },
};

export const sectionShaper: Shaper = {
  key: 'sectionIds',
  transform: (model, ids, t) =>
    ids.reduce((m, id) => {
      const s = sectionOf(m, id);
      const direction = t.mirrored ? (s.direction === 'left' ? 'right' : 'left') : s.direction;
      return putSection(m, { ...s, points: s.points.map((q) => mapPt(t, q)), direction });
    }, model),
  copy: null,
};
