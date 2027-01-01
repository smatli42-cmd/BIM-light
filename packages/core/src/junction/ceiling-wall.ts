// Stěna, která sahá do stropu podkroví (sádrokarton, vata), podle priority materiálů po vrstvách (nález z praxe
// 31. 12. 2026): vrstva stropu s nižší nebo stejnou prioritou než jádro stěny má výřez jen do výšky stěny a nad ní
// pokračuje, vrstva s vyšší prioritou projde stěnou. Počítá se, nic se neukládá.
import { clipRect, difference, planePolygon, polygonsArea, type PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import { joinRank } from '../join-priority/rank.ts';
import type { Model } from '../model/types.ts';
import { simplePieces } from '../section/pieces.ts';
import { slabRoofJoints } from '../slab-roof/joint.ts';
import { slabLayers } from '../slab-roof/layers.ts';
import { ceilingLayers } from '../slab-roof/solids.ts';
import { ceilingPlan } from '../slab-roof/zones.ts';
import { slabLevels } from '../slab/geometry.ts';
import { slabCutRings, slabPlan } from '../slab/plan.ts';
import type { Slab } from '../slab/types.ts';
import type { WallGeometry } from '../wall/geometry.ts';
import { layerLevels, wallHeight } from '../wall-height/resolve.ts';
import type { Wall } from '../wall/types.ts';
import { wallLayerPrisms } from '../wall-roof/attach.ts';
import { aboveLevel } from '../wall-roof/prisms.ts';
import type { PlanCut } from './slab-wall.ts';

/** Nižší výřez je jen zaokrouhlení výšek (mm). */
const THIN = 0.5;

/** Půdorys desky pro spoje se stěnami; strop napojený na střechu i s částí prodlouženou k ní. */
export function jointPlan(m: Model, s: Slab): PlanePolygon[] {
  const joints = s.roofJoin ? slabRoofJoints(m, s) : [];
  if (!joints.length) return slabPlan(m, s);
  return difference(
    ceilingPlan(m, s, joints).zones.flatMap((z) => z.polygons),
    slabCutRings(m, s),
  );
}

/** Stěna ve výškovém pásu skladby. */
export interface WallBand {
  readonly wall: Wall;
  readonly geometry: WallGeometry;
  readonly band: number;
  /** Nejvyšší priorita jádra. */
  readonly core: number;
}

export interface CutSink {
  readonly wall: (layer: number, cuts: readonly PlanCut[]) => unknown;
  readonly slab: (cut: PlanCut) => unknown;
}

/**
 * Část vrstvy stěny, která ve výšce stropu opravdu je. Stěna připojená ke střeše má šikmý vršek a stěna vikýře stojí
 * šikmým spodkem na střeše, takže do stropu pod střechou nezasáhne.
 */
export function partIn(
  m: Model,
  w: Wall,
  polygons: readonly (readonly Vec2[])[],
  own: { readonly bottom: number; readonly flatTop: number },
  range: { readonly bottom: number; readonly top: number },
): (readonly Vec2[])[] {
  const prisms = wallLayerPrisms(m, w, polygons, own.bottom, own.flatTop);
  if (!prisms) return [...polygons];
  const mid = (range.bottom + range.top) / 2;
  return prisms.flatMap((p) => {
    if (p.bottom > mid) return [];
    const up = aboveLevel(planePolygon(p.polygon), p.top, range.bottom + THIN);
    const over = p.base ? aboveLevel(up, p.base, mid) : [];
    const rest = over.length
      ? difference(
          up,
          over.map((x) => x.outer),
        )
      : up;
    return rest.flatMap(simplePieces);
  });
}

/** Kde vrstva stropu se spodkem `z` opravdu je: strop pod střechou končí v pokosu, dřív než jeho obrys; null = celý obrys. */
function layerArea(m: Model, s: Slab): (z: number) => readonly PlanePolygon[] | null {
  const layers = s.roofJoin ? ceilingLayers(m, s) : [];
  if (!layers.length) return () => null;
  return (z) => layers.filter((l) => Math.abs(l.z0 - z) < THIN).flatMap((l) => [...l.bottom, ...l.top]);
}

/** Výřezy stropu `s` (půdorys `plan`) a stěny po vrstvách stropu. */
export function ceilingWallCuts(
  m: Model,
  w: WallBand,
  s: Slab,
  plan: readonly PlanePolygon[],
  out: CutSink,
): void {
  const h = wallHeight(m, w.wall);
  const areaAt = layerArea(m, s);
  let top = slabLevels(m, s).bottom;
  for (const l of slabLayers(m, s)) {
    const bottom = top;
    top += l.thickness;
    const area = areaAt(bottom);
    const through = joinRank(m, l.materialId) > w.core;
    const cuts = through
      ? (area ?? plan).flatMap(simplePieces).map((footprint) => ({ footprint, bottom, top, by: s.id }))
      : [];
    w.geometry.layers.forEach((layer, i) => {
      if (through) return out.wall(i, cuts);
      const own = layerLevels(h, i, w.band);
      const range = { bottom: Math.max(bottom, own.bottom), top: Math.min(top, own.top) };
      if (range.top - range.bottom < THIN) return;
      for (const footprint of partIn(m, w.wall, layer.polygons, own, range))
        if (!area || area.some((p) => polygonsArea(clipRect([p], footprint)) > 1))
          out.slab({ footprint, ...range, by: w.wall.id });
    });
  }
}
