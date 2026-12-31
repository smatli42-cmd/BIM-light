// Obsah instance skupiny pro poznání změny (skupiny-rozbor chyby 1, 2): členové všech druhů a prvky
// v hostitelích ze skupiny (otvory ve stěnách skupiny, i nově přidané). Posun celé instance se
// pozná podle kotevních bodů (konce stěn a trámů, obrysy, body místností a elektra).
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { Vec3 } from './copy.ts';
import { leafMembers } from './members.ts';
import { sameContent } from './same-content.ts';
import { railingsOnStairs } from './stairs.ts';

/** Záznam prvku libovolného druhu (prvek, schodiště, zábradlí, otvor, místnost, kóta, otvor v desce, elektro…). */
export const recordOf = (m: Model, id: Id): unknown =>
  m.elements[id] ??
  m.stairs[id] ??
  m.railings[id] ??
  m.cabinets[id] ??
  m.worktops[id] ??
  m.items[id] ??
  m.openings[id] ??
  m.rooms[id] ??
  m.dimensions[id] ??
  m.slabOpenings[id] ??
  m.electroElements[id] ??
  m.planLevelDims[id] ??
  m.levelDims[id] ??
  m.sectionDims[id] ??
  m.compositionTags[id];

/**
 * Id obsahu instance: členové + otvory ve stěnách skupiny + zábradlí na schodištích skupiny. Elektro na stěně,
 * které členem není, se do ostatních instancí nekopíruje – jeho přidání proto není změna obsahu (RD-38).
 */
export function contentIds(m: Model, groupId: Id): Id[] {
  const ids = leafMembers(m, groupId);
  const walls = new Set(ids.filter((id) => m.elements[id]?.category === 'wall'));
  const stairs = new Set(ids.filter((id) => m.stairs[id]));
  if (!walls.size && !stairs.size) return ids;
  const set = new Set(ids);
  for (const r of railingsOnStairs(m, stairs)) set.add(r.id);
  for (const o of Object.values(m.openings)) if (walls.has(o.hostId)) set.add(o.id);
  return [...set];
}

/** Změnil obsah instance sám příkaz (`raw` = model hned po něm), ne až navázaný přepočet? */
export function touchedByCommand(before: Model, raw: Model, id: Id): boolean {
  const [was, now] = [contentIds(before, id), contentIds(raw, id)];
  return (
    was.length !== now.length ||
    was.some((x, i) => x !== now[i] || !sameContent(before, raw, recordOf(before, x), recordOf(raw, x)))
  );
}

const flat = (p: { x: number; y: number }) => ({ x: p.x, y: p.y, z: 0 });

/** Body, podle kterých se pozná posun celé instance; prázdné = prvek se s instancí nehýbe (otvor, kóta). */
export function anchors(m: Model, id: Id): Vec3[] {
  const el = m.elements[id];
  if (el?.category === 'wall') return [flat(el.path.start), flat(el.path.end)];
  if (el?.category === 'beam') return [el.start, el.end];
  if (el) return el.outline.map(flat);
  const stair = m.stairs[id];
  if (stair) return stair.points.map(flat);
  const railing = m.railings[id];
  if (railing) return railing.segments.flatMap((s) => (s.kind === 'free' ? s.points.map(flat) : []));
  const room = m.rooms[id];
  if (room) return [flat(room.seed)];
  const hole = m.slabOpenings[id];
  if (hole) return hole.outline.map(flat);
  const e = m.electroElements[id];
  if (e?.host.kind === 'free') return [flat(e.host.point)];
  const cab = m.cabinets[id];
  if (cab) {
    const a = (cab.angle * Math.PI) / 180;
    const p = cab.position;
    return [flat(p), flat({ x: p.x + 1000 * Math.cos(a), y: p.y + 1000 * Math.sin(a) })];
  }
  const it = m.items[id];
  if (it) {
    const a = (it.rotation * Math.PI) / 180;
    return [flat(it.point), flat({ x: it.point.x + 1000 * Math.cos(a), y: it.point.y + 1000 * Math.sin(a) })];
  }
  const lv = m.planLevelDims[id];
  return lv ? [flat(lv.point)] : [];
}
