// Stěna připojená ke střeše končí i pod trámy, které na ní leží (hlášení uživatele 2026-11-28: „pozednice
// je ve stěně“). Archicad „oříznout k prvku“, tesařská praxe: pozednice leží na koruně zdi, obvodová zeď
// končí pod ní, štítová jde pod střechu mezi krokve. Zarážka = vodorovný trám, jehož půdorys zasahuje do
// stěny a spodní líc je nad spodkem stěny a pod vrškem, který by stěna jinak měla (střecha / výška stěny).
// Trám zastaví stěnu jen v šířce trámu: koruna je rovná přímo pod pozednicí, vrstvy vedle ní jdou k šikmině
// (uživatel 2026-12-22 „Ano, dotáhnout“, DP-16; do té doby byla rovná celá tloušťka).
// Pozednice, která končí o líc štítu (plate-ends.ts, 2026-11-29), zastaví korunu i v rohu pod štítem, tam
// v celé tloušťce (nad korunou v rohu pokračuje štít); trám,
// který napříč stěnou jen končí (pozednice s přesahem do štítu), stěnu neprořízne – leží v kapse. Trám, který stěnou
// prochází, má v ní otvor jen ve svém průřezu a zdivo nad ním pokračuje (nález z praxe 31. 12. 2026).
import { beamSection, beamSolid, hull2 } from '../beam/geometry.ts';
import { allBeams } from '../beam/queries.ts';
import type { Beam } from '../beam/types.ts';
import {
  clipRect,
  differenceNear,
  planePolygon,
  polygonsArea,
  type PlanePolygon,
} from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { modelMemo } from '../memo/model-memo.ts';
import { countWork } from '../memo/work-counts.ts';
import type { Model } from '../model/types.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { wallSection } from '../wall/queries.ts';
import { plateEnd } from './plate-ends.ts';
import type { WallGap } from './stop-columns.ts';
import { zAt, type RoofFace } from './underside.ts';

/** Půdorys trámu, pod kterým má stěna vršek ve výšce `z` (spodní líc trámu, mm nad ±0). */
export interface TopStop extends WallGap {
  /** Vyšší stěny (štíty), o jejichž líc trám končí – v rohu s nimi má stěna korunu ve výšce `z`. */
  readonly gables: readonly Id[];
}

const MIN_AREA = 100;

/** Směr a tloušťka přímé stěny (oblouk: null – zarážka jen v šířce trámu). */
export interface WallLine {
  readonly dir: Vec2;
  readonly thickness: number;
}

const PARALLEL = Math.sin((15 * Math.PI) / 180);

const isAlong = (a: Vec2, b: Vec2, line: WallLine | null): boolean => {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  if (!line || len < 1) return false;
  return Math.abs(((b.x - a.x) / len) * line.dir.y - ((b.y - a.y) / len) * line.dir.x) <= PARALLEL;
};

/** Koruna v rohu pod štítem: pás za koncem `to` trámu dlouhý `ext`, přes celou tloušťku stěny. */
function cornerBand(from: Vec2, to: Vec2, half: number, ext: number): Vec2[] {
  const len = Math.hypot(to.x - from.x, to.y - from.y);
  const d = { x: (to.x - from.x) / len, y: (to.y - from.y) / len };
  const q = { x: to.x + d.x * ext, y: to.y + d.y * ext };
  const n = { x: -d.y * half, y: d.x * half };
  return [
    { x: to.x - n.x, y: to.y - n.y },
    { x: q.x - n.x, y: q.y - n.y },
    { x: q.x + n.x, y: q.y + n.y },
    { x: to.x + n.x, y: to.y + n.y },
  ];
}

/** Konec `to` trámu vnikl za vnitřní líc vyšší stěny jen částečně (přesah pozednice do štítu = kapsa). */
function inPocket(
  model: Model,
  b: Beam,
  from: Vec2,
  to: Vec2,
  z: number,
  footprint: readonly Vec2[],
): boolean {
  const e = plateEnd(model, b.storeyId, from, to, z);
  const w = e.wallId ? model.elements[e.wallId] : undefined;
  if (w?.category !== 'wall' || !pointInPolygon(to, footprint)) return false;
  const d = Math.hypot(e.point.x - to.x, e.point.y - to.y);
  return d > 0.5 && d < wallSection(model, w).thickness - 1;
}

/** Vyšší stěna, o jejíž líc konec `to` trámu dosedá, a délka koruny pod ní v rohu (2 × její tloušťka). */
function gableAt(model: Model, b: Beam, from: Vec2, to: Vec2, z: number): { id: Id; ext: number } | null {
  const e = plateEnd(model, b.storeyId, from, to, z);
  const w = e.wallId ? model.elements[e.wallId] : undefined;
  if (w?.category !== 'wall' || Math.hypot(e.point.x - to.x, e.point.y - to.y) > 2) return null;
  return { id: w.id, ext: 2 * wallSection(model, w).thickness };
}

/** Zarážka trámu podél stěny: půdorys trámu a koruna v rozích pod štíty, o které končí. */
function alongStop(model: Model, b: Beam, stop: FlatBeam, line: WallLine): TopStop[] {
  const [p, q] = stop.axis;
  const half = 2 * line.thickness + stop.width;
  const ends = [
    [q, p],
    [p, q],
  ] as const;
  const corners = ends.flatMap(([from, to]) => {
    const g = gableAt(model, b, from, to, stop.z);
    return g ? [{ id: g.id, band: cornerBand(from, to, half, g.ext) }] : [];
  });
  // Trám a rohy zvlášť: pásy se trámu dotýkají jen hranou a jejich sjednocení je u natočeného domu nespolehlivé.
  const gables = corners.map((c) => c.id);
  return [stop.polygon, ...corners.map((c) => c.band)].map((polygon) => ({
    polygon,
    z: stop.z,
    over: Infinity,
    gables,
  }));
}

interface FlatBeam {
  readonly polygon: readonly Vec2[];
  readonly z: number;
  readonly top: number;
  readonly axis: readonly [Vec2, Vec2];
  readonly width: number;
  readonly box: Box;
}

/** Obálka: x od–do, y od–do. */
type Box = readonly [number, number, number, number];

function boxOf(pts: readonly Vec2[]): Box {
  const [xs, ys] = [pts.map((p) => p.x), pts.map((p) => p.y)];
  return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
}

const apart = (a: Box, b: Box) => a[1] < b[0] || b[1] < a[0] || a[3] < b[2] || b[3] < a[2];

/** Vodorovný trám → půdorys a spodní líc; šikmý nebo svislý (krokev, sloupek) → null. */
function flatBeam(model: Model, b: Beam): FlatBeam | null {
  countWork('beamStop');
  const s = beamSolid(model, b);
  if (Math.abs(s.axis.a.z - s.axis.b.z) > 1) return null;
  const pts = s.faces.flat();
  const polygon = hull2(pts);
  const width = beamSection(model, b).width;
  const zs = pts.map((p) => p.z);
  const [z, top] = [Math.min(...zs), Math.max(...zs)];
  return polygon.length >= 3
    ? { polygon, z, top, axis: [s.axis.a, s.axis.b], width, box: boxOf(polygon) }
    : null;
}

interface KnownBeam {
  readonly type: unknown;
  readonly storey: unknown;
  readonly flat: FlatBeam | null;
}

const known = new WeakMap<Beam, KnownBeam>();
const square = (c: Beam['startCut']) => !c || c.kind === 'square';

/**
 * Tvar trámu podle objektu trámu (fronta VJ-1): trám s rovnými konci závisí jen na sobě, svém typu a podlaží.
 * Konec seříznutý k jinému prvku závisí i na něm, ten se počítá pro každý model znovu.
 */
function flatBeamOf(model: Model, b: Beam): FlatBeam | null {
  if (!square(b.startCut) || !square(b.endCut)) return flatBeam(model, b);
  const [type, storey] = [model.beamTypes[b.typeId], model.storeys[b.storeyId]];
  const hit = known.get(b);
  if (hit && hit.type === type && hit.storey === storey) return hit.flat;
  const flat = flatBeam(model, b);
  known.set(b, { type, storey, flat });
  return flat;
}

/** Vodorovné trámy hlavního modelu jednou pro model – všechny stěny pod střechou je zkouší tytéž. */
const flatBeams = modelMemo(
  () => '',
  (model: Model): readonly { b: Beam; stop: FlatBeam }[] =>
    allBeams(model).flatMap((b) => {
      const stop = b.variant.kind === 'main' ? flatBeamOf(model, b) : null;
      return stop ? [{ b, stop }] : [];
    }),
);

const centroid = (pts: readonly Vec2[]): Vec2 => ({
  x: pts.reduce((s, p) => s + p.x, 0) / pts.length,
  y: pts.reduce((s, p) => s + p.y, 0) / pts.length,
});

/** Vršek, který by stěna měla v bodě bez trámu: spodní líc střechy + odsazení, mimo střechu `flatTop`. */
function topAt(faces: readonly RoofFace[], q: Vec2, offset: number, flatTop: number): number {
  const f = faces.find((x) => pointInPolygon(q, x.polygon));
  return f ? zAt(f, q) + offset : flatTop;
}

/** Nižší zbytek zdiva nad trámem se nezdí: trám leží na koruně stěny (mm). */
const LEAST_OVER = 100;

/** Kam nad trám napříč stěnou zdivo nesahá: jeho vršek, nebo všude, když je hned pod střechou. */
function overBeam(
  overlap: readonly PlanePolygon[],
  faces: readonly RoofFace[],
  top: number,
  range: { flatTop: number; offset: number },
): number {
  const under = faces.flatMap((f) =>
    clipRect(overlap, f.polygon).flatMap((p) => p.outer.map((q) => zAt(f, q) + range.offset)),
  );
  const rest = differenceNear(
    overlap,
    faces.map((f) => f.polygon),
  );
  const highest = Math.max(...under, ...(polygonsArea(rest) > MIN_AREA ? [range.flatTop] : []));
  return highest - top < LEAST_OVER ? Infinity : top;
}

/** Zarážky vršku stěny o trámy, které na ní leží (jen stejné podlaží budovy a hlavní model). */
export function beamStops(
  model: Model,
  footprint: readonly Vec2[],
  line: WallLine | null,
  faces: readonly RoofFace[],
  range: { bottom: number; flatTop: number; offset: number },
): TopStop[] {
  const wall = planePolygon(footprint);
  const out: TopStop[] = [];
  const box = boxOf(footprint);
  for (const { b, stop } of flatBeams(model)) {
    // Obálky bez společné plochy: průnik by byl prázdný.
    if (stop.z <= range.bottom + 1 || apart(box, stop.box)) continue;
    const overlap = clipRect(wall, stop.polygon);
    if (polygonsArea(overlap) < MIN_AREA) continue;
    const c = centroid(overlap[0]?.outer ?? stop.polygon);
    if (stop.z >= topAt(faces, c, range.offset, range.flatTop) - 1) continue;
    const [p0, p1] = stop.axis;
    const along = isAlong(p0, p1, line);
    // Trám napříč, který ve stěně končí (přesah pozednice do štítu), leží v kapse – stěnu neprořízne.
    if (
      !along &&
      (inPocket(model, b, p1, p0, stop.z, footprint) || inPocket(model, b, p0, p1, stop.z, footprint))
    )
      continue;
    out.push(
      ...(line && along
        ? alongStop(model, b, stop, line)
        : [
            { polygon: stop.polygon, z: stop.z, over: overBeam(overlap, faces, stop.top, range), gables: [] },
          ]),
    );
  }
  return out;
}
