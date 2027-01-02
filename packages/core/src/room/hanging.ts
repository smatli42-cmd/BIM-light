// Stěny, které nesahají k podlaze (nález z praxe 2026-12-28; ČSN 73 4301 – plocha se měří v úrovni podlahy):
// bok vikýře nad šikminou, nadpraží, stěna zavěšená pod stropem. Místnost neohraničují a plochu ani obvod
// nemění; stěna se šikmým spodkem (`roofBase`) ohraničuje jen tam, kde k podlaze dosáhne. Jejich líce
// se do povrchů místnosti počítají dál a jejich hmota z objemu ubírá (hanging-volume.ts).
import { clipRect, difference, planePolygon, polygonsArea, unionRings } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { recentModels } from '../memo/model-memo.ts';
import type { Model } from '../model/types.ts';
import { signedArea } from '../slab/geometry.ts';
import { wallGeometry } from '../wall/geometry.ts';
import { boundingWalls } from './bounding.ts';
import type { RoomShape } from './shape.ts';
import type { Room } from './types.ts';
import type { Wall } from '../wall/types.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { wallLayerPrisms } from '../wall-roof/attach.ts';
import { aboveLevel, prismsAtLevel, type Prism } from '../wall-roof/prisms.ts';
import { flatPlane } from '../wall-roof/underside.ts';

/** Mezera pod stěnou, která místnost ještě ohraničuje (mm): kabina WC, sokl, stěna na skladbě podlahy. */
export const FLOOR_GAP = 300;

export interface WallFeet {
  /** Půdorys, kde stěna dosahuje k podlaze. */
  readonly floor: readonly (readonly Vec2[])[];
  /** Části nad podlahou (hranoly bez děr). */
  readonly hanging: readonly Prism[];
}

const cache = new WeakMap<Model, Map<string, WallFeet>>();

/** Výška podlahy, ke které stěna dosahuje (mm nad ±0): podlaží, u zvýšené podlahy místnosti ta. */
export const footLevel = (model: Model, storeyId: Id, floorOffset = 0): number =>
  (model.storeys[storeyId]?.elevation ?? 0) + Math.max(0, floorOffset);

/**
 * Půdorys stěny rozdělený na část u podlahy (`floorZ` mm nad ±0) a část nad ní. `shape` = model, ze kterého se bere
 * obrys (fáze místnosti, phase-model.ts); výška je vždy z celého modelu, jinak by se kvůli ní počítala celá stavba znovu.
 */
export function wallFeet(model: Model, w: Wall, floorZ: number, shape = model): WallFeet {
  const known = cache.get(shape) ?? new Map<string, WallFeet>();
  cache.set(shape, known);
  const key = `${w.id}|${floorZ}`;
  const hit = known.get(key);
  if (hit) return hit;
  const feet = splitFeet(model, w, floorZ, shape);
  known.set(key, feet);
  return feet;
}

function splitFeet(model: Model, w: Wall, floorZ: number, shape: Model): WallFeet {
  const outlines = wallGeometry(shape, w, Number.NEGATIVE_INFINITY).outlines;
  const limit = floorZ + FLOOR_GAP;
  let h: ReturnType<typeof wallHeight>;
  try {
    h = wallHeight(model, w);
  } catch {
    return { floor: outlines, hanging: [] };
  }
  if (!w.roofBase && h.bottom <= limit) return { floor: outlines, hanging: [] };
  const flat = (): Prism[] =>
    outlines.map((polygon) => ({ polygon, bottom: h.bottom, top: flatPlane(h.top) }));
  const prisms = wallLayerPrisms(model, w, outlines, h.bottom, h.flatTop) ?? flat();
  const floor: (readonly Vec2[])[] = [];
  const hanging: Prism[] = [];
  for (const p of prisms) {
    // Zdivo nad trámem má pod sebou totéž zdivo, které k podlaze dosahuje.
    if (p.raised) continue;
    const all = planePolygon(p.polygon);
    const over = p.base ? aboveLevel(all, p.base, limit) : p.bottom > limit ? all : [];
    hanging.push(...over.map((q) => ({ ...p, polygon: q.outer })));
    const rest = over.length ? difference(all, over.map((q) => q.outer)) : all; // prettier-ignore
    floor.push(...rest.filter((q) => polygonsArea([q]) > 1).map((q) => q.outer));
  }
  return hanging.length ? { floor, hanging } : { floor: outlines, hanging };
}

/** Půdorysy stěn jen tam, kde dosahují k podlaze. */
export const floorSolids = (
  model: Model,
  walls: readonly Wall[],
  floorZ: number,
  shapeOf: (wallId: Id) => Model = () => model,
) => walls.flatMap((w) => wallFeet(model, w, floorZ, shapeOf(w.id)).floor);

export interface HangingWall {
  readonly wallId: Id;
  /** Části nad podlahou uvnitř místnosti. */
  readonly prisms: readonly Prism[];
}

/** Stěny nad podlahou uvnitř obrysu (oříznuté obrysem). */
function hangingInside(
  model: Model,
  walls: readonly Wall[],
  floorZ: number,
  outline: readonly Vec2[],
): HangingWall[] {
  return walls.flatMap((w) => {
    const prisms = wallFeet(model, w, floorZ).hanging.flatMap((p) =>
      clipRect(planePolygon(p.polygon), outline)
        .filter((q) => polygonsArea([q]) > 100)
        .map((q) => ({ ...p, polygon: q.outer })),
    );
    return prisms.length ? [{ wallId: w.id, prisms }] : [];
  });
}

/** Poslední obrys místnosti a co v něm visí. */
const inRoom = recentModels<{ readonly outline: readonly Vec2[]; readonly walls: readonly HangingWall[] }>();

/** Stěny nad podlahou v místnosti; ptá se na ně líc každé stěny zvlášť, počítají se jednou. */
function roomHanging(model: Model, room: Room, outline: readonly Vec2[]): readonly HangingWall[] {
  const known = inRoom(model);
  const level = footLevel(model, room.storeyId, room.floorOffset);
  const key = `${room.storeyId}|${level}|${room.status}|${JSON.stringify(room.variant)}|${room.id}`;
  const hit = known.get(key);
  if (hit?.outline === outline) return hit.walls;
  const all = boundingWalls(model, room.storeyId, room.status, room.variant);
  const walls = hangingInside(model, all, level, outline);
  known.set(key, { outline, walls });
  return walls;
}

/** Obrysy stěn nad podlahou jako ostrovy (místnost vlevo od hrany) – pro líce a jejich povrchy. */
export function hangingLoops(model: Model, room: Room, g: Pick<RoomShape, 'outline'>): Vec2[][] {
  return roomHanging(model, room, g.outline).flatMap(({ prisms }) =>
    unionRings(prisms.map((p) => p.polygon)).map(({ outer }) =>
      signedArea(outer) > 0 ? [...outer].reverse() : [...outer],
    ),
  );
}

/** Části stěn nad podlahou uvnitř místnosti. */
export function hangingPrisms(model: Model, room: Room, g: Pick<RoomShape, 'outline'>): Prism[] {
  return roomHanging(model, room, g.outline).flatMap((h) => h.prisms);
}

/** Půdorysy stěn nad podlahou, které v místnosti procházejí výškou `z` (stěna zavěšená pod stropem ubírá z něj). */
export function hangingAt(
  model: Model,
  room: Room,
  g: Pick<RoomShape, 'outline'>,
  z: number,
): (readonly Vec2[])[] {
  return hangingPrisms(model, room, g).flatMap((p) => prismsAtLevel([p], z - 1).above);
}
