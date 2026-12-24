// Dotazy nad stěnami v modelu (bez změn dat).
import { fail } from '../commands/types.ts';
import type { Id } from '../ids/index.ts';
import type { PathEnd } from '../geometry/index.ts';
import { countWork } from '../memo/work-counts.ts';
import type { Model } from '../model/types.ts';
import type { ConnectionSide, ConnectionType, WallConnection } from '../relation/types.ts';
import { markedBand } from './band-mark.ts';
import { bandIndexAt, bandOfType, crossSection, DEFAULT_CUT_HEIGHT, type CrossSection } from './layers.ts';
import type { Wall, WallType } from './types.ts';

export function getWall(model: Model, id: Id): Wall {
  const el = model.elements[id];
  if (!el || el.category !== 'wall') fail('not-found', `Stěna ${id} neexistuje`);
  return el;
}

/** Stěna podle id, nebo undefined (neexistuje / není stěna). */
export function findWall(model: Model, id: Id | null | undefined): Wall | undefined {
  const el = id ? model.elements[id] : undefined;
  return el?.category === 'wall' ? el : undefined;
}

export function getWallType(model: Model, id: Id): WallType {
  const t = model.wallTypes[id];
  if (!t) fail('not-found', `Typ stěny ${id} neexistuje`);
  return t;
}

/** Stěny podle seznamu prvků (neměnný, změna prvku = nový seznam); ptají se na ně i smyčky přes stěny. */
const wallLists = new WeakMap<Model['elements'], readonly Wall[]>();

export function allWalls(model: Model): Wall[] {
  let list = wallLists.get(model.elements);
  if (!list) {
    list = Object.values(model.elements).filter((e): e is Wall => e.category === 'wall');
    wallLists.set(model.elements, list);
  }
  return [...list];
}

/**
 * Příčný řez stěny v rovině řezu půdorysu; u lichoběžníkové stěny v místě `u` (0 = začátek, 1 = konec
 * referenční čáry, výchozí začátek).
 */
export function wallSection(model: Model, wall: Wall, cutHeight = DEFAULT_CUT_HEIGHT, u = 0): CrossSection {
  const type = getWallType(model, wall.typeId);
  const band = markedBand(wall) ?? bandIndexAt(type, cutHeight - wall.height.baseOffset);
  return sectionOfBand(type, wall, band, u);
}

/** Řez ve výchozí výšce, i když se počítá jiný výškový pás: poloha okna je v celé stěně jedna. */
export const homeSection = (model: Model, wall: Wall, u = 0): CrossSection => {
  const type = getWallType(model, wall.typeId);
  return sectionOfBand(type, wall, bandIndexAt(type, DEFAULT_CUT_HEIGHT - wall.height.baseOffset), u);
};

const sectionOfBand = (type: WallType, wall: Wall, band: number, u: number): CrossSection =>
  crossSection(wall, bandOfType(type, band), u, bandOfType(type, type.bands.length - 1));

/** Je stěna lichoběžníková (proměnná tloušťka)? */
export const isTapered = (wall: Wall): boolean => !!wall.taper && wall.taper.start !== wall.taper.end;

export const allConnections = (model: Model): WallConnection[] =>
  Object.values(model.relations).filter((r) => r.kind === 'wall-connection');

type ByWall = ReadonlyMap<Id, readonly WallConnection[]>;

/** Rejstřík stěna → napojení; drží se podle seznamu vztahů (neměnný, změna vztahu = nový seznam). */
const byWall = new WeakMap<Model['relations'], ByWall>();

function connectionIndex(model: Model): ByWall {
  const hit = byWall.get(model.relations);
  if (hit) return hit;
  countWork('connectionIndex');
  const out = new Map<Id, WallConnection[]>();
  for (const c of allConnections(model))
    for (const id of new Set([c.relating.wallId, c.related.wallId])) {
      const list = out.get(id);
      if (list) list.push(c);
      else out.set(id, [c]);
    }
  byWall.set(model.relations, out);
  return out;
}

/** Napojení, kterých se stěna účastní (v pořadí vztahů modelu; vztahy se procházejí jednou, fronta 10-1). */
export const connectionsOf = (model: Model, wallId: Id): WallConnection[] => [
  ...(connectionIndex(model).get(wallId) ?? []),
];

export const endToType = (end: PathEnd): ConnectionType => (end === 'start' ? 'ATSTART' : 'ATEND');
export const typeToEnd = (t: ConnectionType): PathEnd | null =>
  t === 'ATSTART' ? 'start' : t === 'ATEND' ? 'end' : null;

/** Strana vztahu patřící dané stěně a protější strana. */
export function sidesFor(c: WallConnection, wallId: Id): { own: ConnectionSide; other: ConnectionSide } {
  return c.relating.wallId === wallId
    ? { own: c.relating, other: c.related }
    : { own: c.related, other: c.relating };
}
