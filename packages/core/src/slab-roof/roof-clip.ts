// Ořez společných vrstev střechy napojeným stropem (vzor Archicad 2026-12-01; jen nad stropem od nálezů ze skutečného
// projektu 30. 12. 2026): nad půdorysem stropu si střecha nechá společné vrstvy jen pod pokosem, mimo něj (nad boční
// stěnou, nad místností bez stropu) zůstane celá skladba a stěna k ní dosáhne.
import { difference, planePolygon, type PlanePolygon } from '../covering/polygon.ts';
import { insidePolygons } from '../covering/clip-line.ts';
import { convexOf } from '../cutout/plate.ts';
import { ringLength } from '../footing/rings.ts';
import type { Vec2 } from '../geometry/index.ts';
import { triangulateShape } from '../geometry/triangulate-rings.ts';
import type { Id } from '../ids/index.ts';
import { modelMemo } from '../memo/model-memo.ts';
import { readValue } from '../memo/read-value.ts';
import type { Model } from '../model/types.ts';
import { roofGeometry } from '../roof/planes.ts';
import { findRoof } from '../roof/queries.ts';
import { cutRoofSolids } from '../roof/holes.ts';
import { signedArea, slabLevels } from '../slab/geometry.ts';
import type { Slab } from '../slab/types.ts';
import { canJoinStatus } from '../wall/auto-connect.ts';
import { clipPrismExact, type LayerPrism } from './clip.ts';
import { crossingWalls, lowWalls } from './extent.ts';
import { slabRoofJoints, type HalfSpace, type RoofJoint } from './joint.ts';
import { sharedLayerCount, slabLayers } from './layers.ts';
import { openToRoof } from './shaft-walls.ts';
import { ceilingLayers, joinedCeilings } from './solids.ts';
import { ceilingPlan } from './zones.ts';

export interface RoofClip {
  readonly plane: number;
  readonly shared: number;
  /** Co si nechají společné vrstvy nad stropem. */
  readonly keep: HalfSpace;
  /** Výška, nad kterou má střecha nad stropem jen zbylé vrstvy (joint.ts). */
  readonly zoneZ: number;
  /** Půdorys stropu po konvexních kusech. */
  readonly over: readonly (readonly Vec2[])[];
  /** Strop je napojený na hlavní střechu, tahle střecha je vikýř na ní. */
  readonly main?: true;
}

/** Užší zbytek na kraji stropu je jen chyba výpočtu nebo nedotažený obrys (mm). */
const NARROW = 5;
/** Jak daleko od líce příčky se zjišťuje, že na ni z obou stran navazuje strop (mm). */
const SIDE = 50;

const ccw = (r: readonly Vec2[]) => (signedArea(r) < 0 ? [...r].reverse() : r);

function convexParts(p: PlanePolygon): readonly (readonly Vec2[])[] {
  if (!p.holes.length) return convexOf(ccw(p.outer)).map(ccw);
  const pts = [p.outer, ...p.holes].flat();
  return triangulateShape(p.outer, p.holes).map((t) => ccw(t.map((i) => pts[i] as Vec2)));
}

/**
 * Hlavy příček mezi dvěma stropy: příčka končí pod stropy, takže nad ní střecha pokračuje stejně jako nad nimi (jinak
 * by nad ní zůstal pruh celé skladby). Příčka připojená ke střeše sem nepatří – ta dojde až k celé skladbě.
 */
function partitionHeads(model: Model, slab: Slab, ceilings: readonly PlanePolygon[]): PlanePolygon[] {
  const heads = lowWalls(model, slab).flatMap(({ path, ring }) => {
    if (path.kind !== 'line') return [];
    const l = Math.hypot(path.end.x - path.start.x, path.end.y - path.start.y) || 1;
    const d = { x: (path.end.x - path.start.x) / l, y: (path.end.y - path.start.y) / l };
    const n = { x: -d.y, y: d.x };
    const across = ring.map((p) => p.x * n.x + p.y * n.y);
    const ends = ring.map((p) => p.x * d.x + p.y * d.y);
    const [s0, s1] = [Math.min(...across), Math.max(...across)];
    const [t0, t1] = [Math.min(...ends), Math.max(...ends)];
    const at = (t: number, s: number) => ({ x: d.x * t + n.x * s, y: d.y * t + n.y * s });
    const mid = (t0 + t1) / 2;
    if (![s0 - SIDE, s1 + SIDE].every((s) => insidePolygons(at(mid, s), ceilings))) return [];
    // Roh příček vyplní prodloužení o tloušťku.
    const e = s1 - s0;
    return planePolygon([at(t0 - e, s0), at(t1 + e, s0), at(t1 + e, s1), at(t0 - e, s1)]);
  });
  return heads.length ? difference(heads, crossingWalls(model, slab)) : [];
}

/** Hlavní střecha, na kterou je střecha vikýře napojená. */
const mainOf = (model: Model, roofId: Id): Id | undefined => findRoof(model, roofId)?.joinRoof?.roofId;

/**
 * Střecha vikýře nad stropem napojeným na hlavní střechu (zkouška podkroví 31. 12. / 3): strop zatepluje i tady, takže
 * nad ním nemá společné vrstvy ani vikýř – jinak by ve studené půdě visel kus izolace bez návaznosti.
 */
function mainCeilings(model: Model, roofId: Id): RoofClip[] {
  const roof = findRoof(model, roofId);
  const mainId = mainOf(model, roofId);
  if (!roof || !mainId || mainId === roofId) return [];
  const planes = roofGeometry(model, roof).planes.map((p) => p.edge);
  // Strop jiného podlaží je pod místností, kterou vikýř zatepluje; bouraný strop nový vikýř nemění.
  const near = joinedCeilings(model, mainId).filter(
    (s) => s.storeyId === roof.storeyId && canJoinStatus(s.status, roof.status),
  );
  return near.flatMap((slab) => {
    const shared = sharedLayerCount(model, slab, roof);
    const joints = shared ? slabRoofJoints(model, slab) : [];
    if (!joints.length) return [];
    const layers = slabLayers(model, slab).slice(0, shared);
    const zoneZ = slabLevels(model, slab).bottom + layers.reduce((a, l) => a + l.thickness, 0);
    // Skutečný líc stropu; jeho obrys prodloužený k okapu sahá i tam, kde pod vikýřem žádný strop není.
    // Rozhoduje izolace: kde se ke kaslíku protáhla jen deska, strop nezatepluje.
    const warm = ceilingLayers(model, slab).filter((l) => Math.abs(l.z1 - zoneZ) < 0.5);
    const over = warm.flatMap((l) => l.bottom).flatMap(convexParts);
    return planes.map((plane) => ({
      main: true as const,
      plane,
      shared,
      zoneZ,
      over,
      keep: { n: { x: 0, y: 0, z: -1 }, k: -zoneZ },
    }));
  });
}

const compute = modelMemo(
  (roofId: Id) => roofId,
  (model, roofId: Id): RoofClip[] => {
    const list = joinedCeilings(model, roofId).flatMap((slab) => {
      const joints = slabRoofJoints(model, slab).filter((j) => j.roofKeep);
      const plan = joints.length ? ceilingPlan(model, slab, slabRoofJoints(model, slab)) : null;
      return plan ? [{ slab, joints, polygons: plan.zones.flatMap((z) => z.polygons) }] : [];
    });
    const all = list.flatMap((c) => c.polygons);
    const roof = findRoof(model, roofId);
    const ids = list.map((c) => c.slab.id);
    const open = roof ? openToRoof(model, roof, all, ids) : [];
    const own = list.flatMap(({ slab, joints, polygons }) => {
      const heads = list.length > 1 ? partitionHeads(model, slab, all) : [];
      const over = difference([...polygons, ...heads], open).flatMap(convexParts);
      return joints.map((j: RoofJoint) => ({
        plane: j.plane,
        shared: j.shared,
        keep: j.roofKeep as HalfSpace,
        zoneZ: j.zoneZ,
        over,
      }));
    });
    return [...own, ...mainCeilings(model, roofId)];
  },
  40,
);

/** Ořez střechy napojenými stropy po rovinách. */
export const roofClips = (model: Model, roofId: Id): readonly RoofClip[] =>
  [roofId, mainOf(model, roofId)].some((id) => id && joinedCeilings(model, id).length)
    ? readValue(model, `roofClips/${roofId}`, (m) => compute(m, roofId))
    : [];

const away = (h: HalfSpace): HalfSpace => ({ n: { x: -h.n.x, y: -h.n.y, z: -h.n.z }, k: -h.k });
const wide = (p: PlanePolygon) => Math.abs(signedArea(p.outer)) > (ringLength(p.outer) / 2) * NARROW;

/** Těleso vrstvy po ořezu jedním stropem: část pod pokosem a to, co leží mimo půdorys stropu. */
function clipOne<T extends LayerPrism>(s: T, c: RoofClip): T[] {
  const gone = clipPrismExact(s, away(c.keep));
  if (!gone.length) return [s];
  const below = clipPrismExact(s, c.keep).map((p) => ({ ...s, ...p }));
  const free = gone
    .flatMap((g) => [g.bottom, g.top])
    .some((r) => difference(planePolygon(ccw(r)), c.over).some(wide));
  const above = gone.map((g) => ({ ...s, ...g }));
  return free ? [...below, ...cutRoofSolids(above, c.over)] : below;
}

/** Ořízne společné vrstvy tělesa roviny střechy (roof/solids.ts); prázdné = vrstva nad stropem zmizí. */
export function clipRoofSolid<T extends LayerPrism & { plane: number; layer: number }>(
  clips: readonly RoofClip[],
  s: T,
): T[] {
  return clips
    .filter((c) => c.plane === s.plane && s.layer < c.shared)
    .reduce<T[]>((list, c) => list.flatMap((x) => clipOne(x, c)), [s]);
}

/** Leží bod půdorysu nad stropem? */
export const overCeiling = (c: Pick<RoofClip, 'over'>, q: Vec2): boolean =>
  c.over.some((outer) => insidePolygons(q, [{ outer, holes: [] }]));
