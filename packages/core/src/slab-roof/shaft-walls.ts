// Zdi na kraji napojeného stropu (nález z praxe 31. 12. 2026): zeď připojená ke střeše, která má strop jen z jedné
// strany (kolem výřezu pro schodiště, u místnosti bez stropu), dojde k celé skladbě střechy v celé své tloušťce. Bez
// toho by v rohu u nároží kousek, který zasáhne pod vodorovnou část stropu, prorazil izolaci až pod bednění.
import { insidePolygons } from '../covering/clip-line.ts';
import {
  difference,
  intersectPolys,
  planePolygon,
  polygonsArea,
  type PlanePolygon,
} from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { signedArea } from '../slab/geometry.ts';
import { canJoinStatus } from '../wall/auto-connect.ts';
import { allWalls } from '../wall/queries.ts';
import { wallFootprint } from '../wall-roof/footprint.ts';
import type { Roof } from '../roof/types.ts';

/** Jak daleko za lícem zdi se zjišťuje, jestli tam strop je; užší proužek mezi zdí a výřezem strop není (mm). */
const SIDE = 150;
/** Menší překryv je jen chyba výpočtu (mm²). */
const TINY = 1000;

interface RoofWall {
  readonly ring: readonly Vec2[];
  readonly width: number;
  /** Kolmo ke zdi přes celou tloušťku a `SIDE` za ni. */
  readonly across: Vec2;
  /** Kolmo ke zdi o `SIDE`. */
  readonly side: Vec2;
}

/** Kde se u hrany otvoru hledá zeď (mm). */
const NEAR = [-SIDE, -SIDE / 3, SIDE / 3, SIDE];

const ccw = (r: readonly Vec2[]) => (signedArea(r) < 0 ? [...r].reverse() : r);
const shifted = (polys: readonly PlanePolygon[], v: Vec2, k: 1 | -1): PlanePolygon[] => {
  const move = (r: readonly Vec2[]) => r.map((p) => ({ x: p.x + k * v.x, y: p.y + k * v.y }));
  return polys.map((p) => ({ outer: move(p.outer), holes: p.holes.map(move) }));
};

/** Přímé zdi připojené k téže střeše. */
function wallsTo(model: Model, roof: Roof): RoofWall[] {
  return allWalls(model).flatMap((w) => {
    const { path } = w;
    if (w.roofAttach?.roofId !== roof.id || path.kind !== 'line' || !canJoinStatus(w.status, roof.status))
      return [];
    const l = Math.hypot(path.end.x - path.start.x, path.end.y - path.start.y);
    if (l < 1) return [];
    const n = { x: -(path.end.y - path.start.y) / l, y: (path.end.x - path.start.x) / l };
    const ring = ccw(wallFootprint(model, w));
    const s = ring.map((p) => p.x * n.x + p.y * n.y);
    const width = Math.max(...s) - Math.min(...s);
    const by = (k: number) => ({ x: n.x * k, y: n.y * k });
    return [{ ring, width, across: by(width + SIDE), side: by(SIDE) }];
  });
}

/** Otvor ve stropu, kolem kterého jdou ke střeše zdi aspoň ze dvou stran (schodiště, ne výlez na půdu). */
function isShaft(outline: readonly Vec2[], walls: readonly RoofWall[]): boolean {
  const r = ccw(outline);
  const beside = r.filter((a, i) => {
    const b = r[(i + 1) % r.length] as Vec2;
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const n = { x: (b.y - a.y) / l, y: -(b.x - a.x) / l };
    const at = (k: number) => ({ x: (a.x + b.x) / 2 + n.x * k, y: (a.y + b.y) / 2 + n.y * k });
    return walls.some((w) => NEAR.some((k) => insidePolygons(at(k), planePolygon(w.ring))));
  });
  return beside.length > 1;
}

/** Části zdi pod stropem `ceiling`, vedle kterých strop `beside` aspoň z jedné strany není, a proužky vedle nich. */
function edgeParts(
  w: RoofWall,
  ceiling: readonly PlanePolygon[],
  beside: readonly PlanePolygon[],
): { parts: PlanePolygon[]; strips: PlanePolygon[] } {
  const own = intersectPolys(ceiling, planePolygon(w.ring));
  if (polygonsArea(own) < TINY) return { parts: [], strips: [] };
  const sides = ([1, -1] as const).map((k) => {
    const there = intersectPolys(own, shifted(beside, w.across, k));
    if (polygonsArea(own) - polygonsArea(there) < TINY) return { parts: [], strips: [] };
    const parts = difference(
      own,
      there.map((p) => p.outer),
    );
    return { parts, strips: shifted(parts, w.side, k === 1 ? -1 : 1) };
  });
  return { parts: sides.flatMap((x) => x.parts), strips: sides.flatMap((x) => x.strips) };
}

/** Zbytky zdí na kraji stropu kratší než jejich tloušťka (konec zdi kousek za výřezem): sloupek by prorazil izolaci. */
function stubs(
  walls: readonly RoofWall[],
  rest: readonly PlanePolygon[],
  edge: readonly (readonly Vec2[])[],
) {
  const at = edge.map((outer) => ({ outer, holes: [] }));
  return walls.flatMap((w) => {
    const ring = planePolygon(w.ring);
    if (polygonsArea(intersectPolys(at, ring)) < TINY) return [];
    return intersectPolys(rest, ring).filter((p) => polygonsArea([p]) < w.width * w.width);
  });
}

/**
 * Místa v půdorysu stropů, nad kterými si střecha nechá celou skladbu: šachta se zdmi až ke střeše a zdi na kraji
 * stropu. Druhý průchod přidá roh dvou takových zdí (vedle sebe má jednu z nich, ne prázdno).
 */
export function openToRoof(
  model: Model,
  roof: Roof,
  ceilings: readonly PlanePolygon[],
  slabIds: readonly Id[],
): (readonly Vec2[])[] {
  const walls = wallsTo(model, roof);
  if (!walls.length || !ceilings.length) return [];
  const shafts = Object.values(model.slabOpenings)
    .filter((o) => o.hostIds.some((id) => slabIds.includes(id)) && isShaft(o.outline, walls))
    .map((o) => ccw(o.outline));
  const solid = difference(ceilings, shafts);
  const outer = (polys: readonly PlanePolygon[]) => polys.map((p) => p.outer);
  const edges = walls.map((w) => edgeParts(w, solid, solid));
  const first = outer(edges.flatMap((e) => e.parts));
  const rest = first.length ? difference(solid, first) : solid;
  const beside = difference(rest, outer(edges.flatMap((e) => e.strips)));
  const corners = first.length ? outer(walls.flatMap((w) => edgeParts(w, rest, beside).parts)) : [];
  const edge = [...first, ...corners];
  const left = corners.length ? difference(rest, corners) : rest;
  return [...shafts, ...edge, ...outer(stubs(walls, left, [...shafts, ...edge]))];
}
