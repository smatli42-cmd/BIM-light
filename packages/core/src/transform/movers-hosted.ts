// Posunovače prvků v hostiteli: otvory ve stěnách, otvory v deskách, elektro prvky, místnosti. Prvek, jehož
// hostitel se ve stejné operaci posouvá, jde s ním (posune ho hostitel); při kopii s hostitelem se přepojí
// na kopii hostitele. Otvor ve stěně: svislá složka zvedne parapet; poloha se promítne na stěnu pod středem.
import { mapLeader } from '../room/leader.ts';
import { add, dot, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { putRooms, putSlabOpenings } from '../model/update.ts';
import { stationAt } from '../opening/along.ts';
import { rehostOpenings } from '../opening/rehost.ts';
import { copiedSlabOpening } from '../slab-opening/copy.ts';
import { putOpeningCopies, putSlabOpeningCopies } from '../window/tags.ts';
import { movedBy } from '../commands/opening/edit.ts';
import { assertOpenings, openingOf } from '../commands/opening/shared.ts';
import { moveDormersByHoles } from '../commands/dormer/move.ts';
import { slabOpeningOf } from '../commands/slab-opening/edit.ts';
import { checkOnWall, electroOf, putElectro } from '../commands/electro/shared.ts';
import { wallOf } from '../commands/lookup.ts';
import { roomOf } from '../commands/room/room.ts';
import { nextRoomNumber } from '../room/queries.ts';
import type { ElectroElement } from '../electro/types.ts';
import type { Room } from '../room/types.ts';
import { flat, has, type Mover, type SelectionIds, type Vec3 } from './types.ts';
import { coveringsForCopies } from '../covering/face-keys.ts';

const openingsFree = (m: Model, ids: readonly Id[], sel: SelectionIds) =>
  ids.filter((id) => !has(sel.wallIds, openingOf(m, id).hostId));

function shiftedOpening(m: Model, id: Id, v: Vec3) {
  const o = movedBy(m, openingOf(m, id), flat(v));
  return Math.abs(v.z) < 1e-9 ? o : { ...o, sill: o.sill + v.z };
}

export const openingMover: Mover = {
  key: 'openingIds',
  label: 'otvory',
  move(model, ids, v, _ctx, sel) {
    const free = openingsFree(model, ids, sel);
    const moved = free.map((id) => shiftedOpening(model, id, v));
    return assertOpenings(rehostOpenings(model, moved), free);
  },
  copy(model, ids, vs, ctx, maps, sel) {
    // Otvory ve kopírovaných stěnách zkopírovala už stěna (jdou s ní).
    const free = openingsFree(model, ids, sel);
    const copies = vs.flatMap((v, i) =>
      free.map((id) => {
        const c = { ...shiftedOpening(model, id, v), id: ctx.newId() };
        maps[i]?.set(id, c.id);
        return c;
      }),
    );
    const created = copies.map((o) => o.id);
    return { model: assertOpenings(putOpeningCopies(model, copies), created), created };
  },
  grips(model, id) {
    const o = openingOf(model, id);
    const path = wallOf(model, o.hostId).path;
    return [o.offset, o.offset + o.width / 2, o.offset + o.width].map((s) => ({
      ...stationAt(path, s).point,
      z: o.sill,
    }));
  },
};

/**
 * Deska podle místnosti, která se posouvá i se stěnami: sama se neposune (jde za stěnami), takže její vybraný otvor
 * neodnese – posune se sám. Dřív zůstal stát, po kopii na jiné podlaží dokonce v odkladišti 10 km daleko.
 */
export function followsMovedRoom(m: Model, slabId: Id, sel: SelectionIds): boolean {
  const s = m.elements[slabId];
  return s?.category === 'slab' && !!s.link && has(sel.roomIds, s.link.roomId) && !!sel.wallIds?.length;
}

/** Otvor v desce, jehož všechny desky se posouvají, posune deska (slab.move). */
const slabOpeningsFree = (m: Model, ids: readonly Id[], sel: SelectionIds) =>
  ids.filter((id) => {
    const hosts = slabOpeningOf(m, id).hostIds;
    return !hosts.every((h) => has(sel.slabIds, h)) || hosts.some((h) => followsMovedRoom(m, h, sel));
  });

const shiftOutline = (pts: readonly Vec2[], v: Vec3) => pts.map((q) => add(q, flat(v)));

export const slabOpeningMover: Mover = {
  key: 'slabOpeningIds',
  label: 'otvory v deskách',
  // Otvor vikýře posune celý vikýř (commands/dormer/move.ts).
  move: (model, ids, v, ctx, sel) => {
    const r = moveDormersByHoles(model, slabOpeningsFree(model, ids, sel), flat(v), ctx, sel.roofIds);
    return putSlabOpenings(
      r.model,
      r.rest.map((id) => {
        const o = slabOpeningOf(model, id);
        return { ...o, outline: shiftOutline(o.outline, v) };
      }),
    );
  },
  copy(model, ids, vs, ctx, maps) {
    const copies = vs.flatMap((v, i) =>
      ids.map((id) => {
        const o = slabOpeningOf(model, id);
        const map = maps[i] as Map<Id, Id>;
        // S deskou zkopírovanou zároveň patří kopie otvoru kopii desky.
        const hostIds = o.hostIds.map((h) => map.get(h) ?? h);
        const c = { ...copiedSlabOpening(o, ctx.newId(), map), hostIds, outline: shiftOutline(o.outline, v) };
        map.set(id, c.id);
        return c;
      }),
    );
    return { model: putSlabOpeningCopies(model, copies), created: copies.map((o) => o.id) };
  },
  grips: (model, id) => slabOpeningOf(model, id).outline.map((p) => ({ ...p, z: 0 })),
};

function shiftedElectro(m: Model, el: ElectroElement, v: Vec3, wallId?: Id): ElectroElement {
  const h = el.host;
  if (h.kind === 'free') return { ...el, host: { ...h, point: add(h.point, flat(v)) } };
  if (wallId) return { ...el, host: { ...h, wallId } };
  const t = stationAt(wallOf(m, h.wallId).path, h.offset).tangent;
  const next = { ...el, host: { ...h, offset: h.offset + dot(flat(v), t) } };
  checkOnWall(m, next);
  return next;
}

const hostWall = (el: ElectroElement) => (el.host.kind === 'wall' ? el.host.wallId : null);

export const electroMover: Mover = {
  key: 'electroIds',
  label: 'elektro prvky',
  move: (model, ids, v, _ctx, sel) =>
    putElectro(
      model,
      ids
        .map((id) => electroOf(model, id))
        .filter((el) => !has(sel.wallIds, hostWall(el) ?? ''))
        .map((el) => shiftedElectro(model, el, v)),
    ),
  copy(model, ids, vs, ctx, maps) {
    let m = model;
    const copies = vs.flatMap((v, i) =>
      ids.map((id) => {
        const el = electroOf(model, id);
        const w = hostWall(el);
        const c = { ...shiftedElectro(m, el, v, w ? maps[i]?.get(w) : undefined), id: ctx.newId() };
        maps[i]?.set(id, c.id);
        return c;
      }),
    );
    m = putElectro(model, copies);
    return { model: m, created: copies.map((c) => c.id) };
  },
  grips(model, id) {
    const el = electroOf(model, id);
    const h = el.host;
    const p = h.kind === 'free' ? h.point : stationAt(wallOf(model, h.wallId).path, h.offset).point;
    return [{ ...p, z: el.height ?? 0 }];
  },
};

function shiftedRoom(r: Room, v: Vec3): Room {
  const sh = (p: Vec2) => add(p, flat(v));
  return {
    ...r,
    seed: sh(r.seed),
    ...(r.stampAt && { stampAt: sh(r.stampAt) }),
    ...(r.tagLeader && { tagLeader: mapLeader(r.tagLeader, sh) }),
    ...(r.manualOutline && { manualOutline: r.manualOutline.map(sh) }),
  };
}

export const roomMover: Mover = {
  key: 'roomIds',
  label: 'místnosti',
  move: (model, ids, v) =>
    putRooms(
      model,
      ids.map((id) => shiftedRoom(roomOf(model, id), v)),
    ),
  copy(model, ids, vs, ctx, maps) {
    let m = model;
    const created: Id[] = [];
    vs.forEach((v, i) =>
      ids.forEach((id) => {
        const r = roomOf(model, id);
        const map = maps[i] ?? new Map<Id, Id>();
        const c = {
          ...shiftedRoom(r, v),
          id: ctx.newId(),
          number: nextRoomNumber(m, r.storeyId),
          ...(r.coverings && { coverings: coveringsForCopies(r.coverings, map) }),
        };
        m = putRooms(m, [c]);
        maps[i]?.set(id, c.id);
        created.push(c.id);
      }),
    );
    return { model: m, created };
  },
  grips: (model, id) => [{ ...roomOf(model, id).seed, z: 0 }],
};
