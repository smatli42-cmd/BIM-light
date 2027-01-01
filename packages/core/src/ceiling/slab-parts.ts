// Místnost rozdělená podle stropních desek nad sebou (fronta nálezů 31. 12. 2026): každá část má výšku po nejnižší desku,
// kde žádná není, sahá k vršku místnosti nebo ke střeše. Platí jen u výchozího vršku místnosti, zadaná výška se nedělí.
import { plainModel } from '../beam-box/plain.ts';
import { intersectPolys, polygonsArea, unionAll, type PlanePolygon } from '../covering/polygon.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { Room } from '../room/types.ts';
import { polygonPerimeter } from '../slab/geometry.ts';
import type { Slab } from '../slab/types.ts';
import { ceilingLayers } from '../slab-roof/solids.ts';
import { lowestPart } from '../wall-roof/lowest.ts';
import { zAt } from '../wall-roof/underside.ts';
import { linedHeadroom } from './lining.ts';
import { minus } from './minus.ts';
import { COVER, slabsOver } from './structure.ts';

type Polys = readonly PlanePolygon[];

export interface SlabPart {
  /** Deska nad částí; chybí u hlavního stropu a tam, kde deska není. */
  readonly slabId?: Id;
  /** Část bez desky vedle části s deskou. */
  readonly open?: true;
  /** Výška nad čistou podlahou (mm). */
  readonly height: number;
  readonly polygons: Polys;
}

export interface RoomLevels {
  /** Čistá podlaha, hlavní strop a vršek místnosti bez desek (mm nad ±0,000). */
  readonly floor: number;
  readonly structure: number;
  readonly top: number;
}

/** Menší plocha je nepřesnost výpočtu (mm²), užší pruh mezera mezi deskou a stěnou (mm). */
const SLIVER = 1e4;
const STRIP = 100;
const SAME = 0.5;
/** Deska níž než `PASS` s aspoň `LOFT` volna nad sebou je podesta nebo patro na spaní, ne strop. */
const PASS = 2000;
const LOFT = 1800;

/** Půdorys desky; strop napojený na střechu sahá až k ní, kaslík na trám má vlastní část. */
function areaOf(m: Model, slab: Slab): Polys {
  const own: Polys = [{ outer: slab.outline, holes: slab.holes ?? [] }];
  const face = slab.roofJoin ? ceilingLayers(plainModel(m), slab)[0]?.bottom : undefined;
  return face?.length ? unionAll(own, face) : own;
}

/** Nejvyšší místo střechy nad plochou, nejvýš vršek místnosti (mm nad ±0,000). */
function roofOver(m: Model, r: Room, polys: Polys, top: number): number {
  const faces = linedHeadroom(m, r).filter((f) => polygonsArea(intersectPolys(polys, f.region)) > 1);
  const parts = faces.map((face, i) => ({ face, polygons: lowestPart(polys, faces, i) }));
  const size = parts.reduce((a, p) => a + polygonsArea(p.polygons), 0);
  if (size < polygonsArea(polys) - SLIVER) return top;
  const tops = parts.flatMap((p) => p.polygons.flatMap((q) => q.outer.map((v) => zAt(p.face, v))));
  return Math.min(top, Math.max(...tops));
}

const thin = (p: PlanePolygon) =>
  (2 * polygonsArea([p])) / [p.outer, ...p.holes].reduce((a, h) => a + polygonPerimeter(h), 0) < STRIP;

interface Found {
  readonly id: Id;
  readonly bottom: number;
  polygons: Polys;
}

/** Části pod deskami od nejnižší a zbytek bez desky. */
function covered(m: Model, r: Room, whole: Polys, { floor, structure, top }: RoomLevels) {
  const slabs = slabsOver(m, r, whole, floor).filter(
    (s) =>
      s.bottom < top &&
      (Math.abs(s.bottom - structure) < SAME || s.bottom - floor >= PASS || top - s.top <= LOFT),
  );
  const found: Found[] = [];
  const holes: PlanePolygon[] = [];
  let left: Polys = whole;
  for (const { slab, bottom } of slabs) {
    const area = areaOf(m, slab);
    const own = intersectPolys(left, area);
    if (polygonsArea(own) < SLIVER || roofOver(m, r, own, top) <= bottom) continue;
    const same = found.find((f) => Math.abs(f.bottom - bottom) < SAME);
    if (same) same.polygons = unionAll(same.polygons, own);
    else found.push({ id: slab.id, bottom, polygons: own });
    for (const h of slab.holes ?? []) holes.push({ outer: h, holes: [] });
    left = minus(left, area).filter((p) => polygonsArea([p]) >= 1);
    if (polygonsArea(left) < SLIVER) break;
  }
  return { found, holes, left };
}

/** Části místnosti podle desek; jediná část = celá místnost, null = nad místností žádná deska není. */
export function slabParts(m: Model, r: Room, whole: Polys, level: RoomLevels): SlabPart[] | null {
  const { found, holes, left } = covered(m, r, whole, level);
  if (!found.length) return null;
  const half = polygonsArea(whole) * COVER;
  const size = (f: Found) => polygonsArea(f.polygons);
  const main =
    found.find((f) => Math.abs(f.bottom - level.structure) < SAME) ?? found.find((f) => size(f) >= half);
  const host = main ?? found.reduce((a, f) => (size(f) > size(a) ? f : a));
  // Otvor v desce (schodiště, šachta), mezera u stěny a místo, kde je střecha níž, se počítají k hlavnímu stropu.
  const inHole = (p: PlanePolygon) => polygonsArea(minus([p], holes)) < SLIVER;
  const open = left
    .filter((p) => !thin(p) && !inHole(p))
    .map((p) => ({ p, z: roofOver(m, r, [p], level.top) }))
    .filter(({ z }) => z > host.bottom + SAME);
  const rest = left.filter((p) => !open.some((o) => o.p === p));
  if (found.length === 1 && !open.length) return [{ height: host.bottom - level.floor, polygons: whole }];
  if (rest.length) host.polygons = unionAll(host.polygons, rest);
  return [
    ...found.map((f): SlabPart => ({
      ...(f !== main && { slabId: f.id }),
      ...{ height: f.bottom - level.floor, polygons: f.polygons },
    })),
    ...(open.length
      ? [
          {
            open: true as const,
            height: Math.max(...open.map((o) => o.z)) - level.floor,
            polygons: open.map((o) => o.p),
          },
        ]
      : []),
  ];
}
