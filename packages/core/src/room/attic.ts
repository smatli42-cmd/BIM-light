// Místnost pod šikmou střechou (prvky stavby 9, ČSN 73 4301, střechy S3): světlá výška v bodě = od
// podlahy ke spodnímu líci střechy (nejvýš k vršku místnosti). Část půdorysu se světlou výškou pod
// hranicí (1,30 m, nastavitelné v projektu) se do plochy nezapočítá; kontrola, že nad aspoň polovinou
// započítané plochy je světlá výška ≥ 2,30 m. Čára hranice v půdorysu = vrstevnice spodního líce.
import {
  difference,
  intersectPolys,
  planePolygon,
  polygonsArea,
  type PlanePolygon,
} from '../covering/polygon.ts';
import { leftNormal, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { lineIntervals, type SectionFrame } from '../section/frame.ts';
import { lowestPart } from '../wall-roof/lowest.ts';
import { aboveLevel } from '../wall-roof/prisms.ts';
import type { RoomFace } from '../wall-roof/room-faces.ts';
import { linedHeadroom } from '../ceiling/lining.ts';
import { flatPlane, zAt, type ZPlane } from '../wall-roof/underside.ts';
import type { Room } from './types.ts';

/** Hranice započitatelné světlé výšky (ČSN 73 4301) a kontrolní výška pro polovinu plochy. */
export const ATTIC_LIMIT = 1300;
export const ATTIC_CHECK_HEIGHT = 2300;

export const atticLimit = (model: Model): number => model.project.roomArea?.atticLimit ?? ATTIC_LIMIT;

export interface AtticArea {
  /** Započítaná plocha (mm²) – světlá výška ≥ hranice. */
  readonly counted: number;
  /** Nezapočítaná část pod hranicí (mm²). */
  readonly low: number;
  /** Plocha se světlou výškou ≥ 2,30 m (mm²). */
  readonly high: number;
  /** Objem místnosti (mm³) = ∫ světlá výška. */
  readonly volume: number;
  /** Nejmenší světlá výška nad podlahou (mm). */
  readonly minHeight: number;
  /** Úseky čáry hranice v půdorysu (vrstevnice spodního líce ve výšce hranice). */
  readonly limitLines: readonly [Vec2, Vec2][];
}

/** Integrál roviny nad plochou s dírami: plocha × výška v těžišti. */
function integral(polys: readonly PlanePolygon[], p: ZPlane, base: number): number {
  let sum = 0;
  for (const poly of polys)
    for (const [ring, sign] of [[poly.outer, 1], ...poly.holes.map((h) => [h, -1])] as [Vec2[], number][]) {
      let a = 0;
      let cx = 0;
      let cy = 0;
      ring.forEach((q, i) => {
        const r = ring[(i + 1) % ring.length] as Vec2;
        const k = q.x * r.y - r.x * q.y;
        a += k;
        cx += (q.x + r.x) * k;
        cy += (q.y + r.y) * k;
      });
      if (Math.abs(a) < 1e-9) continue;
      const c = { x: cx / (3 * a), y: cy / (3 * a) };
      sum += sign * Math.abs(a / 2) * (zAt(p, c) - base);
    }
  return sum;
}

/** Úseky přímky {zAt(p) = level} uvnitř ploch. */
function contour(polys: readonly PlanePolygon[], p: ZPlane, level: number): [Vec2, Vec2][] {
  const g = Math.hypot(p.a, p.b);
  if (g < 1e-12 || !polys.length) return [];
  const n = { x: p.a / g, y: p.b / g };
  const k = (level - p.c) / g;
  const right = leftNormal(n);
  const f: SectionFrame = {
    origin: { x: n.x * k, y: n.y * k },
    right,
    look: n,
    length: 0,
    depth: 0,
    parts: [{ u0: -1e8, u1: 1e8, d0: 0 }],
  };
  const at = (u: number) => ({ x: f.origin.x + right.x * u, y: f.origin.y + right.y * u });
  return lineIntervals(
    f,
    polys.flatMap((q) => [q.outer, ...q.holes]),
  ).map(([u0, u1]) => [at(u0), at(u1)]);
}

/** Části místnosti pod jednotlivými plochami střechy, které jsou pod vrškem místnosti. */
function pieces(faces: readonly RoomFace[], base: PlanePolygon[], floor: number, top: number) {
  const out: AtticPiece[] = [];
  faces.forEach((f, i) => {
    const region = lowestPart(base, faces, i);
    if (!region.length) return;
    // Pod vrškem místnosti (jinak rovný strop) a nad podlahou (střecha pod podlahou se nepočítá).
    const above = aboveLevel(region, f, top);
    const under = difference(
      region,
      above.map((q) => q.outer),
    );
    if (under.length) out.push({ region: aboveLevel(under, f, floor), plane: f });
    if (above.length) out.push({ region: above, plane: flatPlane(top) });
  });
  // Díra v jedné střeše leží vždy pod jinou (headroomFaces), takže stačí odečíst vnější obrysy.
  const rest = difference(
    base,
    faces.flatMap((f) => f.region.map((p) => p.outer)),
  );
  if (rest.length) out.push({ region: rest, plane: flatPlane(top) });
  return out;
}

/** Část místnosti pod jednou rovinou stropu: půdorys a rovina jejího vršku. */
export interface AtticPiece {
  readonly region: readonly PlanePolygon[];
  readonly plane: ZPlane;
}

type Outline = { readonly outline: readonly Vec2[]; readonly holes: readonly (readonly Vec2[])[] };

/** Místnost rozdělená podle šikmin nad sebou (výměra, objem i tělo v IFC); null = šikmina ji nezmenšuje. */
export function atticPieces(
  model: Model,
  room: Room,
  { outline, holes }: Outline,
  floor: number,
  height: number,
): AtticPiece[] | null {
  if (outline.length < 3) return null;
  const top = floor + height;
  const base = difference(planePolygon(outline), holes);
  // Plochy nad místností. Střecha nižšího přístavku celá pod podlahou místnosti ji nezmenšuje.
  const faces = linedHeadroom(model, room).filter((f) => {
    const r = intersectPolys(base, f.region);
    return r.length > 0 && polygonsArea(aboveLevel(r, f, floor)) > 1;
  });
  // Pod vršek místnosti musí zasahovat aspoň jedna; strop vikýře nad ním zůstává mezi plochami, protože vyplňuje
  // otvor v hlavní střeše (zkušební stavby 3-2).
  const lowers = faces.some((f) => {
    const r = intersectPolys(base, f.region);
    return polygonsArea(aboveLevel(r, f, top)) < polygonsArea(r) - 1;
  });
  return lowers ? pieces(faces, base, floor, top) : null;
}

/**
 * Plochy místnosti pod střechou; null = místnost není pod žádnou střechou její budovy (nebo je celá
 * pod rovným stropem nad střechou) – pak platí obyčejná plocha. `open` = otvory v podlaze (schodiště).
 */
export function atticArea(
  model: Model,
  room: Room,
  shape: Outline,
  floor: number,
  height: number,
  open: readonly (readonly Vec2[])[] = [],
): AtticArea | null {
  const parts = atticPieces(model, room, shape, floor, height);
  if (!parts) return null;
  const limit = floor + atticLimit(model);
  const check = floor + ATTIC_CHECK_HEIGHT;
  let counted = 0;
  let high = 0;
  let volume = 0;
  let minHeight = height;
  const limitLines: [Vec2, Vec2][] = [];
  for (const { region, plane } of parts) {
    // Kde je v podlaze otvor (schodiště), výměra není – objem a čára hranice zůstávají.
    const walk = difference(region, open);
    counted += polygonsArea(aboveLevel(walk, plane, limit));
    high += polygonsArea(aboveLevel(walk, plane, check));
    volume += integral(region, plane, floor);
    for (const q of region.flatMap((r) => r.outer)) minHeight = Math.min(minHeight, zAt(plane, q) - floor);
    limitLines.push(...contour(region, plane, limit));
  }
  const total = polygonsArea(difference(difference(planePolygon(shape.outline), shape.holes), open));
  return {
    counted,
    low: Math.max(0, total - counted),
    high,
    volume,
    minHeight: Math.max(0, minHeight),
    limitLines,
  };
}
