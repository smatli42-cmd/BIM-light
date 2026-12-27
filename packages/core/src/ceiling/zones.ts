// Světlá výška místnosti (návrh podhledů P2): místnost se rozdělí na části podle podhledu nad nimi, zbytek jde ke
// konstrukci. Z částí se počítá nejmenší výška, objem, započítaná plocha pod šikminou i povrchy stěn a stropu.
import { difference, intersectPolys, polygonsArea, type PlanePolygon } from '../covering/polygon.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { Room } from '../room/types.ts';
import {
  allCeilings,
  roomFloorLevel,
  roomPolys,
  roomStructureLevel,
  sharesSpace,
  solvedCeiling,
} from './solve.ts';

export interface RoomZone {
  /** Podhled nad částí; null = holý strop. */
  readonly ceilingId: Id | null;
  /** Úroveň podhledu (`base` = základní); null = holý strop. */
  readonly levelId: Id | null;
  /** Světlá výška nad čistou podlahou (mm). */
  readonly height: number;
  readonly polygons: readonly PlanePolygon[];
}

export interface RoomHeights {
  /** Výška ke konstrukci (mm). */
  readonly structure: number;
  /** Nejmenší a největší světlá výška (mm). */
  readonly clear: number;
  readonly highest: number;
  /** Části místnosti od nejnižší; bez podhledu jedna, u neuzavřené místnosti žádná. */
  readonly zones: readonly RoomZone[];
}

/** Zbytek menší než 100 cm² je nepřesnost výpočtu, ne kus holého stropu. */
const SLIVER = 1e4;

function compute(m: Model, r: Room): RoomHeights {
  const floor = roomFloorLevel(m, r);
  const structure = roomStructureLevel(m, r) - floor;
  const own = allCeilings(m)
    .filter((c) => sharesSpace(c, r))
    .flatMap((c) => solvedCeiling(m, c.id) ?? [])
    .flatMap((s) => s.levels.map((l) => ({ ...l, ceilingId: s.ceiling.id })))
    .filter((l) => l.plan.length)
    .sort((a, b) => a.bottom - b.bottom);
  let rest: readonly PlanePolygon[] = roomPolys(m, r);
  if (!own.length || !rest.length)
    return {
      structure,
      clear: structure,
      highest: structure,
      zones: rest.length ? [{ ceilingId: null, levelId: null, height: structure, polygons: rest }] : [],
    };
  const zones: RoomZone[] = [];
  for (const l of own) {
    const part = intersectPolys(rest, l.plan);
    if (polygonsArea(part) < SLIVER) continue;
    const left = difference(
      rest,
      part.map((p) => p.outer),
    );
    // Ostrov uvnitř části (díra v obrysu podhledu) zůstává holým stropem.
    const holes = part.flatMap((p) => p.holes.map((h) => ({ outer: h, holes: [] })));
    const inside = holes.length ? intersectPolys(rest, holes) : [];
    const next = [...left, ...inside].filter((p) => polygonsArea([p]) >= SLIVER);
    zones.push({
      ceilingId: l.ceilingId,
      levelId: l.id,
      height: Math.min(structure, l.bottom - floor),
      polygons: next.length ? part : rest,
    });
    rest = next;
    if (!rest.length) break;
  }
  if (rest.length) zones.push({ ceilingId: null, levelId: null, height: structure, polygons: rest });
  const heights = zones.map((z) => z.height);
  return { structure, clear: Math.min(...heights), highest: Math.max(...heights), zones };
}

const cache = new WeakMap<Model, WeakMap<Room, RoomHeights>>();

/** Výšky místnosti (jednou pro model a místnost; upravená kopie místnosti se počítá zvlášť). */
export function roomHeights(m: Model, r: Room): RoomHeights {
  const known = cache.get(m) ?? new WeakMap<Room, RoomHeights>();
  cache.set(m, known);
  const hit = known.get(r);
  if (hit) return hit;
  const h = compute(m, r);
  known.set(r, h);
  return h;
}
