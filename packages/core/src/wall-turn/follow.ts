// Stěna s přehozenou stranou (wall.flipSide): referenční čára stojí a tělo je na druhé straně, takže se prohodí líce.
// Co na líci je (předmět, elektro prvek, obklad a jeho dělení), patří místnosti, ne straně stěny, a zůstane v ní.
import { mapKeys } from '../covering/face-keys.ts';
import type { Id } from '../ids/index.ts';
import { faceOf } from '../item/mount-types.ts';
import type { Model } from '../model/types.ts';
import { putRooms } from '../model/update.ts';
import { allWalls, findWall } from '../wall/queries.ts';

const other = (f: 'ref' | 'opp'): 'ref' | 'opp' => (f === 'ref' ? 'opp' : 'ref');

function turnedWalls(before: Model, m: Model): ReadonlySet<Id> {
  if (before.elements === m.elements) return new Set();
  const turned = allWalls(m).filter((w) => {
    const was = before.elements[w.id] === w ? undefined : findWall(before, w.id);
    return !!was && was.path === w.path && was.side !== w.side;
  });
  return new Set(turned.map((w) => w.id));
}

function turnItems(before: Model, m: Model, walls: ReadonlySet<Id>): Model {
  const items = Object.values(m.items ?? {}).flatMap((it) => {
    const mount = faceOf(it);
    if (!mount || !('wall' in mount.host) || !walls.has(mount.host.wall) || before.items?.[it.id] !== it)
      return [];
    const host = { ...mount.host, face: other(mount.host.face) };
    return [[it.id, { ...it, mount: { ...mount, host } }] as const];
  });
  return items.length ? { ...m, items: { ...m.items, ...Object.fromEntries(items) } } : m;
}

function turnElectro(before: Model, m: Model, walls: ReadonlySet<Id>): Model {
  const els = Object.values(m.electroElements ?? {}).flatMap((el) => {
    const { host } = el;
    if (host.kind !== 'wall' || !walls.has(host.wallId) || before.electroElements?.[el.id] !== el) return [];
    return [[el.id, { ...el, host: { ...host, side: other(host.side) } }] as const];
  });
  return els.length ? { ...m, electroElements: { ...m.electroElements, ...Object.fromEntries(els) } } : m;
}

/** Klíč povrchu `stěna:strana…` otočené stěny s druhou stranou. */
function turnKey(key: string, walls: ReadonlySet<Id>): string {
  const [, wall = '', face, rest = ''] = /^([^:]+):(ref|opp)(.*)$/.exec(key) ?? [];
  return walls.has(wall) ? `${wall}:${other(face === 'ref' ? 'ref' : 'opp')}${rest}` : key;
}

function turnCoverings(before: Model, m: Model, walls: ReadonlySet<Id>): Model {
  const rooms = Object.values(m.rooms).flatMap((r) => {
    if (!r.coverings || before.rooms[r.id]?.coverings !== r.coverings) return [];
    const coverings = mapKeys(r.coverings, (k) => turnKey(k, walls));
    return JSON.stringify(coverings) === JSON.stringify(r.coverings) ? [] : [{ ...r, coverings }];
  });
  return rooms.length ? putRooms(m, rooms) : m;
}

/** Předměty, elektro a povrchy na lících otočených stěn po příkazu. */
export function followTurned(before: Model, m: Model): Model {
  const walls = turnedWalls(before, m);
  if (!walls.size) return m;
  return turnCoverings(before, turnElectro(before, turnItems(before, m, walls), walls), walls);
}
