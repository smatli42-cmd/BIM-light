// Obsah instance skupiny pro poznání změny (skupiny-rozbor chyby 1, 2): členové všech druhů a prvky
// v hostitelích ze skupiny (otvory a elektro ve stěnách skupiny, i nově přidané). Posun celé instance se
// pozná podle kotevních bodů (konce stěn a trámů, obrysy, body místností a elektra).
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { Vec3 } from './copy.ts';
import { leafMembers } from './members.ts';

/** Záznam prvku libovolného druhu (prvek, otvor, místnost, kóta, otvor v desce, elektro, výšková kóta). */
export const recordOf = (m: Model, id: Id): unknown =>
  m.elements[id] ??
  m.openings[id] ??
  m.rooms[id] ??
  m.dimensions[id] ??
  m.slabOpenings[id] ??
  m.electroElements[id] ??
  m.planLevelDims[id] ??
  m.levelDims[id] ??
  m.sectionDims[id] ??
  m.compositionTags[id];

/** Id obsahu instance: členové + otvory a elektro ve stěnách skupiny. */
export function contentIds(m: Model, groupId: Id): Id[] {
  const ids = leafMembers(m, groupId);
  const walls = new Set(ids.filter((id) => m.elements[id]?.category === 'wall'));
  if (!walls.size) return ids;
  const set = new Set(ids);
  for (const o of Object.values(m.openings)) if (walls.has(o.hostId)) set.add(o.id);
  for (const e of Object.values(m.electroElements))
    if (e.host.kind === 'wall' && walls.has(e.host.wallId)) set.add(e.id);
  return [...set];
}

const flat = (p: { x: number; y: number }) => ({ x: p.x, y: p.y, z: 0 });

/** Body, podle kterých se pozná posun celé instance; prázdné = prvek se s instancí nehýbe (otvor, kóta). */
export function anchors(m: Model, id: Id): Vec3[] {
  const el = m.elements[id];
  if (el?.category === 'wall') return [flat(el.path.start), flat(el.path.end)];
  if (el?.category === 'beam') return [el.start, el.end];
  if (el) return el.outline.map(flat);
  const room = m.rooms[id];
  if (room) return [flat(room.seed)];
  const hole = m.slabOpenings[id];
  if (hole) return hole.outline.map(flat);
  const e = m.electroElements[id];
  if (e?.host.kind === 'free') return [flat(e.host.point)];
  const lv = m.planLevelDims[id];
  return lv ? [flat(lv.point)] : [];
}
