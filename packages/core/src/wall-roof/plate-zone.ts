// Zeď pod pozednicí po vrstvách (docs/navrh-podkrovi-detaily.md 1; uživatel 1. 1. 2027 „Ano, u všech“, mění DP-16
// z 22. 12. 2026): nosná vrstva končí rovně pod pozednicí v celé šířce, vrstvy vně nosné dojdou pod první vrstvu
// střechy nad krokvemi a místo kolem pozednice vyplní izolace. Zóny jsou pruhy v půdorysu, takže je stejně čte každý
// výstup, ať se ptá na vrstvu nebo na celou zeď. Nic se neukládá (základ 4).
import { allBeams } from '../beam/queries.ts';
import { clipRect, planePolygon, polygonsArea, unionAll, type PlanePolygon } from '../covering/polygon.ts';
import { dist, dot, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { joinedWalls } from '../junction/joined.ts';
import { modelMemo } from '../memo/model-memo.ts';
import { resolveHeight } from '../model/height.ts';
import type { Model } from '../model/types.ts';
import { layerOverhang } from '../roof-overhang/layer-overhang.ts';
import { isRafterLayer } from '../roof-overhang/rafters.ts';
import { roofWallJunction } from '../roof-overhang/walls.ts';
import { findRoof, roofLayers } from '../roof/queries.ts';
import type { Roof } from '../roof/types.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { builtModel } from '../wall/built-model.ts';
import { wallGeometry } from '../wall/geometry.ts';
import type { CrossSection } from '../wall/layers.ts';
import { allWalls } from '../wall/queries.ts';
import { wallLine } from '../wall/taper.ts';
import type { Wall } from '../wall/types.ts';
import { flatBeamOf, isAlong } from './flat-beam.ts';
import { wallRoofFaces } from './faces.ts';
import { roofLayerUnderside, zAt, type RoofFace } from './underside.ts';

/** Pozednice nad nosnou vrstvou. */
export interface SeatPlate {
  readonly id: Id;
  readonly polygon: readonly Vec2[];
  readonly z: number;
  readonly top: number;
}

export interface PlateZone {
  /** Koruna nosné vrstvy (mm nad ±0) = spodní líc nejnižší pozednice. */
  readonly z: number;
  readonly plates: readonly SeatPlate[];
  /** Pruh nosné vrstvy po délce pozednice, u konce zdi až za roh (proti směru hodin). */
  readonly core: readonly Vec2[];
  /** Obklad a omítka, které na volném konci zdi zahnou přes čelo: kryjí bok výplně a pozednice až pod střechu. */
  readonly caps: readonly (readonly Vec2[])[];
  /** Vrstvy vně nosné a líc, pod který dojdou; null = zůstávají pod krokvemi (nic vně, zeď není pod hranou střechy). */
  readonly outer: { readonly strip: readonly Vec2[]; readonly faces: readonly RoofFace[] } | null;
}

/** Pruh podél zdi: dvě čáry (strana A, strana B) a rozsah po délce. */
interface Lane {
  readonly origin: Vec2;
  readonly d: Vec2;
  readonly a: readonly [Vec2, Vec2];
  readonly b: readonly [Vec2, Vec2];
}

const MIN_AREA = 100;
/** Menší sklon kolmo ke zdi nemá vnější stranu (štít, plochá střecha). */
const LEAST_FALL = 0.02;
const FAR = 1e5;

const ccw = (r: readonly Vec2[]): readonly Vec2[] => {
  const area = r.reduce((s, p, i) => {
    const q = r[(i + 1) % r.length] as Vec2;
    return s + p.x * q.y - q.x * p.y;
  }, 0);
  return area < 0 ? [...r].reverse() : r;
};

const along = (l: Lane, q: Vec2) => dot({ x: q.x - l.origin.x, y: q.y - l.origin.y }, l.d);

/** Bod čáry v místě `t` po délce zdi. */
function onLine([p, q]: readonly [Vec2, Vec2], l: Lane, t: number): Vec2 {
  const [tp, tq] = [along(l, p), along(l, q)];
  const k = (t - tp) / (tq - tp || 1);
  return { x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k };
}

const laneRing = (l: Lane, t0: number, t1: number) =>
  ccw([onLine(l.a, l, t0), onLine(l.a, l, t1), onLine(l.b, l, t1), onLine(l.b, l, t0)]);

function laneOf(
  model: Model,
  wall: Wall,
  a: (s: CrossSection) => number,
  b: (s: CrossSection) => number,
): Lane {
  const p = wall.path;
  const len = dist(p.start, p.end);
  const d = { x: (p.end.x - p.start.x) / len, y: (p.end.y - p.start.y) / len };
  const [la, lb] = [wallLine(model, wall, a), wallLine(model, wall, b)];
  return { origin: p.start, d, a: [la.start, la.end], b: [lb.start, lb.end] };
}

const coreOf = (s: CrossSection) => {
  const own = s.layers.filter((l) => l.layer.function === 'core').flatMap((l) => [l.from, l.to]);
  return { min: Math.min(...own), max: Math.max(...own) };
};
const facesOf = (s: CrossSection) => ({
  min: Math.min(s.faces.ref, s.faces.opp),
  max: Math.max(s.faces.ref, s.faces.opp),
});

/** Rozsah po délce, který v pruhu zabírá zeď a stěny napojené v jejích rozích (roh pod štítem, nároží). */
function reach(model: Model, wall: Wall, l: Lane): readonly [number, number] {
  const band = laneRing(l, -FAR, FAR);
  const rings = [wall.id, ...joinedWalls(model, wall)].flatMap((id) => {
    const w = model.elements[id];
    // Zeď, která pokračuje rovně dál, má vlastní pruh.
    const on =
      w?.category === 'wall' &&
      (w.id === wall.id || !isAlong(w.path.start, w.path.end, { dir: l.d, thickness: 0 }));
    return on ? wallGeometry(model, w, Number.NEGATIVE_INFINITY).outlines : [];
  });
  const ts = rings
    .flatMap((r) => clipRect(planePolygon(r), band))
    .filter((p) => polygonsArea([p]) > MIN_AREA)
    .flatMap((p) => p.outer.map((q) => along(l, q)));
  return [Math.min(...ts), Math.max(...ts)];
}

/** Pozednice po délce zdi s osou v pruhu `lane`; spodek nad patou zdi a pod střechou. */
function seatPlates(model: Model, wall: Wall, lane: Lane, faces: readonly RoofFace[]): SeatPlate[] {
  const ring = laneRing(lane, -FAR, FAR);
  const own = planePolygon(laneRing(lane, 0, dist(wall.path.start, wall.path.end)));
  const { bottom } = resolveHeight(model, wall.height);
  return allBeams(model).flatMap((b) => {
    const flat = b.role === 'wallplate' && b.variant.kind === 'main' ? flatBeamOf(model, b) : null;
    if (!flat || flat.z <= bottom + 1) return [];
    const [p, q] = flat.axis;
    if (!isAlong(p, q, { dir: lane.d, thickness: 0 })) return [];
    const mid = centre(flat.polygon);
    if (!pointInPolygon(mid, ring) || polygonsArea(clipRect(own, flat.polygon)) < MIN_AREA) return [];
    const f = faces.find((x) => pointInPolygon(mid, x.polygon));
    return f && flat.z < zAt(f, mid) - 1
      ? [{ id: b.id, polygon: flat.polygon, z: flat.z, top: flat.top }]
      : [];
  });
}

const centre = (ring: readonly Vec2[]): Vec2 =>
  ring.reduce((s, x) => ({ x: s.x + x.x / ring.length, y: s.y + x.y / ring.length }), { x: 0, y: 0 });

/** Může mít zeď zóny u pozednice? Přímá, připojená vrškem ke střeše; stěny vikýře pozednici nemají (attach.ts). */
function takesPlate(model: Model, wall: Wall): boolean {
  if (!wall.roofAttach || wall.path.kind !== 'line' || wall.outline) return false;
  const dormer = !!wall.generator && !!model.dormers?.[wall.generator.generatorId];
  return !dormer && dist(wall.path.start, wall.path.end) >= 1;
}

const coreLane = (model: Model, wall: Wall): Lane | null => {
  const core = laneOf(model, wall, (s) => coreOf(s).min, (s) => coreOf(s).max); // prettier-ignore
  return [...core.a, ...core.b].every((p) => Number.isFinite(p.x)) ? core : null;
};

/** Pozednice nad zdí: v nosné vrstvě a mimo ni (kontrola modelu, panel zdi). */
export function platesOver(
  model: Model,
  wall: Wall,
): { readonly core: SeatPlate[]; readonly beside: SeatPlate[] } {
  const core = takesPlate(model, wall) ? coreLane(model, wall) : null;
  if (!core) return { core: [], beside: [] };
  const faces = wallRoofFaces(model, wall) ?? [];
  const all = laneOf(model, wall, (s) => facesOf(s).min, (s) => facesOf(s).max); // prettier-ignore
  const own = seatPlates(model, wall, core, faces);
  const beside = seatPlates(model, wall, all, faces).filter((p) => !own.some((o) => o.id === p.id));
  return { core: own, beside };
}

/** Líc první vrstvy nad krokvemi, ke kterému dojdou vrstvy vně nosné; null = krokve tam nejsou. */
function overRafters(model: Model, roof: Roof, first: number): RoofFace[] | null {
  const layers = roofLayers(model, roof);
  const over = layerOverhang(layers, first, model.materials) !== 'stop' && layers[first + 1];
  return over && isRafterLayer(model.materials, layers[first])
    ? roofLayerUnderside(model, roof, first + 1)
    : null;
}

/** Líc střechy pro vrstvy vně nosné zdi pod hranou střechy. */
function outerFaces(model: Model, wall: Wall): RoofFace[] | null {
  const roof = wall.roofAttach && findRoof(model, wall.roofAttach.roofId);
  const j = roof ? roofWallJunction(model, roof) : null;
  return roof && j?.walls.has(wall.id) ? overRafters(model, roof, j.first) : null;
}

function zoneOf(model: Model, wall: Wall): PlateZone | null {
  if (!takesPlate(model, wall) || wall.plateDetail?.core === 'slope') return null;
  const len = dist(wall.path.start, wall.path.end);
  const core = coreLane(model, wall);
  if (!core) return null;
  const faces = wallRoofFaces(model, wall) ?? [];
  const plates = seatPlates(model, wall, core, faces);
  const first = plates[0];
  if (!first) return null;
  const z = Math.min(...plates.map((p) => p.z));
  // Konec pozednice blízko konce zdi: pruh jde až za roh.
  const t = plates.flatMap((p) => p.polygon.map((q) => along(core, q)));
  const near = 2 * Math.abs(facesSpan(model, wall));
  const range = (l: Lane): [number, number] => {
    const [lo, hi] = reach(model, wall, l);
    const [t0, t1] = [Math.min(...t), Math.max(...t)];
    return [t0 < near ? Math.min(lo, t0) : t0, t1 > len - near ? Math.max(hi, t1) : t1];
  };
  const strip = laneRing(core, ...range(core));
  const own = { z, plates, core: strip, caps: endCaps(model, wall, core, strip) };
  return { ...own, outer: outerZone(model, wall, faces, first.polygon[0] as Vec2, range) };
}

/** Povrchové vrstvy zahnuté přes volný konec zdi (junction/free-end.ts) v pruhu nosné vrstvy. */
function endCaps(model: Model, wall: Wall, l: Lane, strip: readonly Vec2[]): (readonly Vec2[])[] {
  const g = wallGeometry(model, wall, Number.NEGATIVE_INFINITY);
  const finishes = g.layers.filter((x) => x.span.layer.function === 'finish');
  const depth = finishes.reduce((s, x) => s + Math.abs(x.span.to - x.span.from), 0);
  const len = dist(wall.path.start, wall.path.end);
  const ends = [
    ...(g.cuts.start.join === 'free' ? [laneRing(l, -depth, depth)] : []),
    ...(g.cuts.end.join === 'free' ? [laneRing(l, len - depth, len + depth)] : []),
  ];
  return ends.flatMap((end) =>
    finishes
      .flatMap((x) => x.polygons)
      .flatMap((r) => clipRect(clipRect(planePolygon(r), strip), end))
      .filter((p) => polygonsArea([p]) > MIN_AREA)
      .map((p) => p.outer),
  );
}

const facesSpan = (model: Model, wall: Wall) => {
  const [a, b] = [wallLine(model, wall, (s) => s.faces.ref), wallLine(model, wall, (s) => s.faces.opp)];
  return dist(a.start, b.start);
};

/** Pruh vrstev vně nosné (strana, kam střecha klesá). */
function outerZone(
  model: Model,
  wall: Wall,
  faces: readonly RoofFace[],
  at: Vec2,
  range: (l: Lane) => [number, number],
): PlateZone['outer'] {
  const over = wall.plateDetail?.outer === 'rafters' ? null : outerFaces(model, wall);
  const f = faces.find((x) => pointInPolygon(at, x.polygon)) ?? faces[0];
  if (!over || !f) return null;
  const all = laneOf(model, wall, (s) => facesOf(s).min, (s) => facesOf(s).max); // prettier-ignore
  // Kladné odsazení leží vlevo od směru zdi.
  const left = { x: -all.d.y, y: all.d.x };
  const fall = -(f.a * left.x + f.b * left.y);
  if (Math.abs(fall) < LEAST_FALL) return null;
  const lane =
    fall > 0
      ? laneOf(model, wall, (s) => coreOf(s).max, (s) => facesOf(s).max) // prettier-ignore
      : laneOf(model, wall, (s) => facesOf(s).min, (s) => coreOf(s).min); // prettier-ignore
  if (dist(lane.a[0], lane.b[0]) < 1) return null;
  return { strip: laneRing(lane, ...range(lane)), faces: over };
}

const zones = modelMemo(
  () => '',
  () => new Map<Id, PlateZone | null>(),
);

/** Zóny zdi pod pozednicí; null = zeď pozednici v nosné vrstvě nemá nebo má nosnou vrstvu ke sklonu. */
export function plateZone(given: Model, wall: Wall): PlateZone | null {
  if (!wall.roofAttach) return null;
  const model = builtModel(given);
  const known = zones(model);
  let z = known.get(wall.id);
  if (z === undefined) known.set(wall.id, (z = zoneOf(model, wall)));
  return z;
}

/** Pruhy izolace nad zdmi, které se ve vrstvě krokví vyříznou (krokev v přesahu začne až před izolací). */
export const roofPlateStrips = (model: Model, roof: Roof): (readonly Vec2[])[] =>
  allWalls(model)
    .filter((w) => w.roofAttach?.roofId === roof.id && w.variant.kind === 'main')
    .flatMap((w) => {
      const outer = plateZone(model, w)?.outer;
      if (!outer) return [];
      // Pozednice smí přečnívat za štít nebo přes přerušenou nadezdívku: krokve ustoupí jen skutečné zdi.
      const walls = [w, ...joinedWalls(model, w).map((id) => model.elements[id] as Wall)];
      const own = walls
        .flatMap((x) => wallGeometry(model, x, Number.NEGATIVE_INFINITY).outlines)
        .flatMap((r) => clipRect(planePolygon(r), outer.strip))
        .filter((p) => polygonsArea([p]) > MIN_AREA);
      return own.reduce<PlanePolygon[]>((all, p) => unionAll(all, [p]), []).map((p) => p.outer);
    });
