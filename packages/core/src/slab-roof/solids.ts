// Tělesa napojeného stropu a ořez střechy (pokyn uživatele 2026-12-01, vzor Archicad). Strop: obrys se
// prodlouží po spádu napojených rovin (hrana nejblíž okapu se posune za okap), každá vrstva je hranol od
// spodního po horní líc oříznutý pokosem (joint.ts). Střecha: společné vrstvy roviny se oříznou pokosem,
// nad stropem zůstanou jen zbylé vrstvy. Čte 3D, řez, výkazy i IFC – jeden výpočet.
import type { Vec3 } from '../covering/frame.ts';
import { intersectPolys, planePolygon, polygonsArea, type PlanePolygon } from '../covering/polygon.ts';
import type { Id } from '../ids/index.ts';
import { modelMemo } from '../memo/model-memo.ts';
import { readValue } from '../memo/read-value.ts';
import type { Model } from '../model/types.ts';
import { slabLevels } from '../slab/geometry.ts';
import type { Slab } from '../slab/types.ts';
import { clipPrismAll, type LayerPrism } from './clip.ts';
import { splitLayer, wholeLayer, type LayerPart } from './layer-body.ts';
import { slabRoofJoints, type HalfSpace } from './joint.ts';
import { slabLayers } from './layers.ts';
import { ceilingPlan } from './zones.ts';

export interface CeilingSolid extends LayerPart {
  readonly elementId: Id;
  readonly materialId: Id;
  readonly core: boolean;
  readonly layer: number;
}

/** Stropy napojené na střechu (s platným napojením). */
export const joinedCeilings = (model: Model, roofId: Id): readonly Slab[] =>
  readValue(model, `joinedCeilings/${roofId}`, (m) =>
    Object.values(m.elements).filter(
      (e): e is Slab => e.category === 'slab' && e.roofJoin?.roofId === roofId,
    ),
  );

/** Vrstva napojeného stropu: obrys spodního a horního líce a tělesa, ze kterých se skládá. */
export interface CeilingLayer {
  /** Výška spodního a horního líce (mm nad ±0,000). */
  readonly z0: number;
  readonly z1: number;
  readonly bottom: readonly PlanePolygon[];
  readonly top: readonly PlanePolygon[];
  readonly solids: readonly CeilingSolid[];
}

/** Vrstvy napojeného stropu odspodu; prázdné = strop není napojený. */
export const ceilingLayers = (model: Model, slab: Slab): readonly CeilingLayer[] =>
  model.elements[slab.id] === slab ? byId(model, slab.id) : compute(model, slab);

const byId = modelMemo(
  (id: Id) => id,
  (model, id: Id) => compute(model, model.elements[id] as Slab),
);

function compute(model: Model, slab: Slab): CeilingLayer[] {
  const joints = slabRoofJoints(model, slab);
  if (!joints.length) return [];
  const plan = ceilingPlan(model, slab, joints);
  let z = slabLevels(model, slab).bottom;
  return slabLayers(model, slab).flatMap((l, layer): CeilingLayer[] => {
    const z0 = z;
    z += l.thickness;
    const body = plan.split ? splitLayer(plan.zones, layer, z0, z) : wholeLayer(plan.zones[0], layer, z0, z);
    if (!body?.parts.length) return [];
    const own = { elementId: slab.id, materialId: l.materialId, core: l.function === 'core', layer };
    return [
      { z0, z1: z, bottom: body.bottom, top: body.top, solids: body.parts.map((p) => ({ ...p, ...own })) },
    ];
  });
}

/** Tělesa vrstev napojeného stropu (odspodu); prázdné = strop není napojený. */
export const ceilingSolids = (model: Model, slab: Slab): CeilingSolid[] =>
  ceilingLayers(model, slab).flatMap((l) => l.solids);

/** Ořez střechy napojenými stropy: rovina → poloprostor, který si nechají její společné vrstvy. */
export function roofClips(model: Model, roofId: Id): { plane: number; shared: number; keep: HalfSpace }[] {
  return joinedCeilings(model, roofId).flatMap((s) =>
    slabRoofJoints(model, s).flatMap((j) =>
      j.roofKeep ? [{ plane: j.plane, shared: j.shared, keep: j.roofKeep }] : [],
    ),
  );
}

/** Ořízne společné vrstvy tělesa roviny střechy (roof/solids.ts) – vrátí null, když vrstva nad stropem zmizí. */
export function clipRoofSolid<T extends LayerPrism & { plane: number; layer: number }>(
  clips: ReturnType<typeof roofClips>,
  s: T,
): T | null {
  const hs = clips.filter((c) => c.plane === s.plane && s.layer < c.shared).map((c) => c.keep);
  if (!hs.length) return s;
  const p = clipPrismAll(s, hs);
  return p ? { ...s, ...p } : null;
}

const area2 = (pts: readonly Vec3[]) =>
  Math.abs(
    pts.reduce((s, p, i) => {
      const q = pts[(i + 1) % pts.length] as Vec3;
      return s + p.x * q.y - q.x * p.y;
    }, 0),
  ) / 2;

/** Výkaz napojeného stropu: plocha spodního líce (podhled, mm²) a objem vrstev (mm³); null = nenapojený. */
export function ceilingMeasures(model: Model, slab: Slab): { area: number; volume: number } | null {
  const layers = ceilingLayers(model, slab);
  const first = layers[0];
  if (!first) return null;
  const solids = layers.flatMap((l) => l.solids);
  const volume = solids.reduce(
    (v, s) =>
      v + ((area2(s.bottom) + area2(s.top)) / 2) * Math.abs((s.top[0]?.z ?? 0) - (s.bottom[0]?.z ?? 0)),
    0,
  );
  // Ostrovy (šachta v místnosti) ve stropu nejsou; otvory odečítá výkaz.
  const hole = (pts: readonly Vec3[]) =>
    slab.holes?.length
      ? polygonsArea(intersectPolys(planePolygon(pts), slab.holes.flatMap(planePolygon)))
      : 0;
  const lost = solids.reduce(
    (v, s) => v + ((hole(s.bottom) + hole(s.top)) / 2) * Math.abs((s.top[0]?.z ?? 0) - (s.bottom[0]?.z ?? 0)),
    0,
  );
  const islands = polygonsArea(intersectPolys(first.bottom, (slab.holes ?? []).flatMap(planePolygon)));
  return { area: polygonsArea(first.bottom) - islands, volume: volume - lost };
}
