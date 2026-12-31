// Podlaha místnosti pod otvorem dveří (prvky stavby 9, základ 14): místnost podle ČSN 73 4301 končí v líci
// stěny (plocha bez otvoru), ale podlaha – vázaná deska, povrch podlahy i spárořez – vede i do průchozího
// otvoru až k podlaze. Výchozí dělení: každá místnost do dělicí linie (`floorLine`, dnes osa stěny; s dveřmi
// linie křídla / zárubně), volba otvoru `floorSplit` dá proužek celý jedné straně nebo žádné.
import { offsetPath, pathLength, type Vec2 } from '../geometry/index.ts';
import { ByInputs } from '../memo/by-inputs.ts';
import { recentModels } from '../memo/model-memo.ts';
import type { Model } from '../model/types.ts';
import { lengthAt } from '../opening/along.ts';
import { openingsOf } from '../opening/geometry.ts';
import type { Opening, OpeningSide } from '../opening/types.ts';
import { polygonPerimeter, signedArea } from '../slab/geometry.ts';
import type { Wall } from '../wall/types.ts';
import {
  clipRect,
  polygonsArea,
  difference,
  intersectPolys,
  planePolygon,
  union,
  type PlanePolygon,
} from '../covering/polygon.ts';
import { atFloor, boundingStatuses, boundingWalls, subPath } from './bounding.ts';
import { boxed, overlaps } from './boxed.ts';
import { footLevel, wallFeet } from './hanging.ts';
import type { RoomGeometry } from './geometry.ts';
import type { RoomShape } from './shape.ts';
import type { Room } from './types.ts';
import { fracAt } from '../wall/taper.ts';
import { wallSection } from '../wall/queries.ts';

/** Otvor, pod kterým vede podlaha: průchozí, až k podlaze, ve stavu, který místnost vidí. */
export const floorOpening = (model: Model, o: Opening, room: Room): boolean =>
  o.kind === 'through' &&
  atFloor(model, o, room.storeyId) &&
  boundingStatuses(room.status).includes(o.status);

/**
 * Dělicí linie podlahy v otvoru jako odsazení od referenční čáry stěny (mm). Dnes osa stěny; až budou
 * dveře, vrátí linii křídla nebo zárubně.
 */
export const floorLine = (model: Model, w: Wall, o: Opening): number => facesAt(model, w, o).axis;

/** Líce stěny ve středu otvoru (lichoběžníková stěna, STAV-steny-tvar). */
const facesAt = (model: Model, w: Wall, o: Opening) =>
  wallSection(model, w, undefined, fracAt(w, o.offset + o.width / 2)).faces;

/** Úsek po délce stěny (mm od začátku). */
interface Span {
  readonly s0: number;
  readonly s1: number;
}

/** Pruh po úseku stěny mezi dvěma odsazeními od referenční čáry. */
function band(w: Wall, { s0, s1 }: Span, a: number, b: number): Vec2[] {
  const len = pathLength(w.path) || 1;
  const [t0, t1] = [s0 / len, s1 / len];
  return [...subPath(offsetPath(w.path, a), t0, t1), ...subPath(offsetPath(w.path, b), t0, t1).reverse()];
}

/** Menší průnik proužku s jinou stěnou je jen dotyk v rohu (mm²). */
const TOUCH = 500;

/** Kde se zkouší, že místnost přiléhá k líci (mm před lícem). */
const [BEFORE, BEHIND] = [1, 3];
/** Kratší úsek je jen zaokrouhlení rohu místnosti (mm). */
const MIN_SPAN = 2;

/**
 * Úseky otvoru, u kterých místnost leží (nález 2026-12-28): k širokému otvoru jich přiléhá víc a místnost může
 * být užší než otvor. Otvor celý v místnosti (běžné dveře) = jeden úsek přesně podle otvoru.
 */
function roomSpans(w: Wall, o: Opening, face: number, away: number, g: RoomShape): Span[] {
  const whole = { s0: o.offset, s1: o.offset + o.width };
  const probe = band(w, whole, face + away * BEFORE, face + away * BEHIND);
  // Místnost jinde než u otvoru (většina podlaží): průnik by byl prázdný.
  if (!overlaps(boxed(probe), boxed(g.outline))) return [];
  return intersectPolys(planePolygon(probe), [{ outer: g.outline, holes: g.holes }]).flatMap((p) => {
    const at = p.outer.map((q) => lengthAt(w.path, q));
    const s0 = Math.min(...at);
    const s1 = Math.max(...at);
    if (s1 - s0 < MIN_SPAN) return [];
    return [{ s0: s0 - whole.s0 < MIN_SPAN ? whole.s0 : s0, s1: whole.s1 - s1 < MIN_SPAN ? whole.s1 : s1 }];
  });
}

/** Proužky podlahy otvoru pro místnost, která leží u líce `side`. */
function stripsFor(model: Model, w: Wall, o: Opening, side: OpeningSide, g: RoomShape): Vec2[][] {
  const split = o.floorSplit ?? 'split';
  if (split === 'none' || (split !== 'split' && split !== side)) return [];
  const faces = facesAt(model, w, o);
  const out = Math.sign(faces[side] - faces.axis) || 1;
  const end = split === 'split' ? floorLine(model, w, o) : faces[side === 'ref' ? 'opp' : 'ref'];
  // 1 mm přesah do místnosti, aby se proužek s obrysem spojil v jeden mnohoúhelník.
  return roomSpans(w, o, faces[side], out, g).map((span) => band(w, span, faces[side] + out, end));
}

/** Půdorys stěny bez jejích vlastních otvorů k podlaze (dveře nové zdi v otvoru staré zdi). */
function standing(model: Model, x: Wall, room: Room, ring: readonly Vec2[]): (readonly Vec2[])[] {
  const holes = openingsAtFloor(model, x, room).map((o) => {
    const faces = facesAt(model, x, o);
    return band(x, { s0: o.offset, s1: o.offset + o.width }, faces.ref, faces.opp);
  });
  return holes.length ? difference(planePolygon(ring), holes).map((p) => p.outer) : [ring];
}

/**
 * Půdorysy ostatních stěn, které stojí v otvoru (nová zeď ve vybouraném otvoru) – podlaha pod nimi není. Kde má
 * taková stěna sama otvor, nestojí (nález z praxe 2026-12-30: podlaha zmizela ze dveří nové zdi).
 */
function wallsInside(model: Model, walls: readonly Wall[], w: Wall, strip: readonly Vec2[], room: Room) {
  const box = boxed(strip);
  const floorZ = footLevel(model, room.storeyId, room.floorOffset);
  return walls
    .filter((x) => x.id !== w.id)
    .flatMap((x) => wallFeet(model, x, floorZ).floor.map((ring) => ({ x, ring })))
    .filter(({ ring }) => overlaps(boxed(ring), box))
    .flatMap(({ x, ring }) => standing(model, x, room, ring))
    .filter((r) => polygonsArea(clipRect(planePolygon(r), strip)) > TOUCH);
}

const openingsAtFloor = (model: Model, w: Wall, room: Room) =>
  openingsOf(model, w.id).filter((o) => floorOpening(model, o, room));

/** Proužky podlahy v otvorech, které patří místnosti (strana = líc, u kterého místnost leží). */
export function floorStrips(model: Model, room: Room, g: RoomShape): Vec2[][] {
  if (g.state !== 'ok' || !g.outline.length) return [];
  const walls = boundingWalls(model, room.storeyId, room.status, room.variant);
  return walls.flatMap((w) =>
    openingsAtFloor(model, w, room)
      .flatMap((o) => (['ref', 'opp'] as const).flatMap((side) => stripsFor(model, w, o, side, g)))
      .flatMap((strip) => {
        const filled = wallsInside(model, walls, w, strip, room);
        return filled.length ? difference(planePolygon(strip), filled).map((p) => [...p.outer]) : [strip];
      }),
  );
}

export interface FloorShape {
  readonly outline: readonly Vec2[];
  readonly holes: readonly (readonly Vec2[])[];
  /** Plocha podlahy (mm²) včetně proužků v otvorech. */
  readonly area: number;
  readonly perimeter: number;
}

const polyArea = (p: PlanePolygon) =>
  Math.abs(signedArea(p.outer)) - p.holes.reduce((a, h) => a + Math.abs(signedArea(h)), 0);

type FloorOutline = Pick<FloorShape, 'outline' | 'holes'>;

/** Podlahy podle tvaru místnosti; drží je okolí (stěny a otvory podlaží) a zaniknou s ním. */
type Around = WeakMap<RoomShape['outline'], FloorOutline | { readonly none: true }>;

const known = new ByInputs<Around>();
const ofModel = recentModels<Around>();

/**
 * Z čeho se kromě tvaru místnosti počítá její podlaha: stěny kolem, jejich typy, půdorysy u podlahy a otvory až
 * k podlaze. Jsou-li tytéž, vrátí se totéž okolí i v dalším modelu.
 */
function around(model: Model, room: Room): Around {
  const key = `${room.storeyId}|${room.floorOffset ?? 0}|${room.status}|${JSON.stringify(room.variant)}`;
  const all = ofModel(model);
  const hit = all.get(key);
  if (hit) return hit;
  const floorZ = footLevel(model, room.storeyId, room.floorOffset);
  const inputs: unknown[] = [floorZ];
  for (const w of boundingWalls(model, room.storeyId, room.status, room.variant))
    inputs.push(
      ...[w, model.wallTypes[w.typeId], wallFeet(model, w, floorZ).floor],
      ...openingsAtFloor(model, w, room),
    );
  const a = known.take(key, inputs, () => new WeakMap());
  all.set(key, a);
  return a;
}

/** Obrys podlahy místnosti bez výměr – stačí k němu tvar místnosti, ne výšky ani objem (fronta VJ-3). */
export function roomFloorOutline(model: Model, room: Room, g: RoomShape): FloorOutline {
  if (g.state !== 'ok' || !g.outline.length) return g;
  const floors = around(model, room);
  const f = floors.get(g.outline) ?? floorOutline(model, room, g) ?? { none: true };
  floors.set(g.outline, f);
  return 'none' in f ? g : f;
}

/** Obrys s proužky v otvorech; null = místnost žádné nemá. */
function floorOutline(model: Model, room: Room, g: RoomShape): FloorOutline | null {
  const strips = floorStrips(model, room, g);
  if (!strips.length) return null;
  const merged = union([{ outer: g.outline, holes: g.holes }], strips);
  const main = merged.reduce<PlanePolygon | undefined>(
    (a, p) => (!a || polyArea(p) > polyArea(a) ? p : a),
    undefined,
  );
  if (!main) return null;
  const outline = signedArea(main.outer) < 0 ? [...main.outer].reverse() : main.outer;
  return { outline, holes: main.holes };
}

/** Obrys podlahy místnosti: obrys místnosti + proužky v otvorech (bez proužků = obrys místnosti). */
export function roomFloorShape(model: Model, room: Room, g: RoomGeometry): FloorShape {
  const f = roomFloorOutline(model, room, g);
  // Podlaha je v podkroví celá, i pod šikminou níž než 1,30 m; `g.area` je tam jen započítaná plocha místnosti.
  const area = polyArea({ outer: f.outline, holes: f.holes });
  if (f === g) return { outline: g.outline, holes: g.holes, area, perimeter: g.perimeter };
  const perimeter = polygonPerimeter(f.outline) + f.holes.reduce((a, h) => a + polygonPerimeter(h), 0);
  return { ...f, area, perimeter };
}
