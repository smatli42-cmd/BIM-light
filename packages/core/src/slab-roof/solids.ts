// Tělesa napojeného stropu a ořez střechy (pokyn uživatele 2026-12-01, vzor Archicad). Strop: obrys se
// prodlouží po spádu napojených rovin (hrana nejblíž okapu se posune za okap), každá vrstva je hranol od
// spodního po horní líc oříznutý pokosem (joint.ts). Ořez střechy nad stropem je v roof-clip.ts. Čte 3D, řez, výkazy i IFC – jeden výpočet.
import type { Vec3 } from '../covering/frame.ts';
import {
  difference,
  intersectPolys,
  planePolygon,
  polygonsArea,
  type PlanePolygon,
} from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { modelMemo } from '../memo/model-memo.ts';
import { readValue } from '../memo/read-value.ts';
import type { Model } from '../model/types.ts';
import { slabLevels } from '../slab/geometry.ts';
import type { Slab } from '../slab/types.ts';
import { splitLayer, wholeLayer, type LayerPart } from './layer-body.ts';
import { slabRoofJoints } from './joint.ts';
import { slabLayers } from './layers.ts';
import { ceilingPlan, withoutHoles, type CeilingPlan } from './zones.ts';
import { slabBoxCut } from '../beam-box/cuts.ts';
import { slabPlan } from '../slab/plan.ts';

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

/** Strop, který má vlastní tělesa vrstev: napojený na střechu, nebo s kaslíkem na trám ve spodních vrstvách. */
export const isLayeredCeiling = (model: Model, slab: Slab): boolean =>
  !!slab.roofJoin || slabBoxCut(model, slab) !== null;

/** Vrstvy napojeného stropu odspodu; prázdné = strop není napojený a kaslík do něj nezasahuje. */
export const ceilingLayers = (model: Model, slab: Slab): readonly CeilingLayer[] =>
  model.elements[slab.id] === slab ? byId(model, slab.id) : compute(model, slab);

/** Vrstvy napojeného stropu, jak vyjdou bez kaslíků (z nich se kaslík sám počítá). */
export const plainCeilingLayers = (model: Model, slab: Slab): readonly CeilingLayer[] =>
  plainById(model, slab.id);

const byId = modelMemo(
  (id: Id) => id,
  (model, id: Id) => compute(model, model.elements[id] as Slab),
);
const plainById = modelMemo(
  (id: Id) => id,
  (model, id: Id) => compute(model, model.elements[id] as Slab, [], false),
);

/** Půdorys po vrstvách: kaslík nahradí jen obložení, izolace nad ním zůstane. */
export function layerPlans(model: Model, slab: Slab, boxes = true): ((layer: number) => CeilingPlan) | null {
  const joints = slabRoofJoints(model, slab);
  const box = boxes ? slabBoxCut(model, slab) : null;
  if (!joints.length && !box) return null;
  const whole: CeilingPlan = joints.length
    ? ceilingPlan(model, slab, joints)
    : { split: true, zones: [{ polygons: slabPlan(model, slab), joints }] };
  if (!box) return () => whole;
  const cut = { split: true, zones: whole.zones.map((z) => withoutHoles(z, box.rings)) };
  return (layer) => (layer < box.layers ? cut : whole);
}

function compute(
  model: Model,
  slab: Slab,
  cuts: readonly (readonly Vec2[])[] = [],
  boxes = true,
): CeilingLayer[] {
  const planOf = layerPlans(model, slab, boxes);
  if (!planOf) return [];
  let z = slabLevels(model, slab).bottom;
  return slabLayers(model, slab).flatMap((l, layer): CeilingLayer[] => {
    const z0 = z;
    z += l.thickness;
    const whole = planOf(layer);
    const plan = cuts.length ? { split: true, zones: whole.zones.map((x) => withoutHoles(x, cuts)) } : whole;
    const body = plan.split ? splitLayer(plan.zones, layer, z0, z) : wholeLayer(plan.zones[0], layer, z0, z);
    if (!body?.parts.length) return [];
    const own = { elementId: slab.id, materialId: l.materialId, core: l.function === 'core', layer };
    return [
      { z0, z1: z, bottom: body.bottom, top: body.top, solids: body.parts.map((p) => ({ ...p, ...own })) },
    ];
  });
}

/** Otvor, který sahá přes okraj některé vrstvy (do pokosu se střechou nebo až za něj). */
const overEdge = (layers: readonly CeilingLayer[], hole: readonly Vec2[]): boolean =>
  layers.some((l) =>
    [l.bottom, l.top].some(
      (face) =>
        polygonsArea(
          difference(
            planePolygon(hole),
            face.map((p) => p.outer),
          ),
        ) > 1,
    ),
  );

/**
 * Vrstvy stropu s otvory: otvor přes okraj stropu (i prodlouženého ke střeše) vyřízne půdorys, otvor uvnitř zůstává
 * v `inner` a vyřízne ho síť vrstvy (ceiling-mesh.ts).
 */
export function openedCeiling(
  model: Model,
  slab: Slab,
  holes: readonly (readonly Vec2[])[],
): { layers: readonly CeilingLayer[]; inner: readonly (readonly Vec2[])[] } {
  const layers = ceilingLayers(model, slab);
  const edge = holes.filter((h) => overEdge(layers, h));
  if (!edge.length) return { layers, inner: holes };
  return { layers: compute(model, slab, edge), inner: holes.filter((h) => !edge.includes(h)) };
}

/** Tělesa vrstev napojeného stropu (odspodu); prázdné = strop není napojený. */
export const ceilingSolids = (model: Model, slab: Slab): CeilingSolid[] =>
  ceilingLayers(model, slab).flatMap((l) => l.solids);

const area2 = (pts: readonly Vec3[]) =>
  Math.abs(
    pts.reduce((s, p, i) => {
      const q = pts[(i + 1) % pts.length] as Vec3;
      return s + p.x * q.y - q.x * p.y;
    }, 0),
  ) / 2;

/**
 * Výkaz napojeného stropu bez ostrovů a otvorů `holes`: plocha spodního líce (podhled, mm²) a objem vrstev (mm³);
 * null = nenapojený.
 */
export function ceilingMeasures(
  model: Model,
  slab: Slab,
  holes: readonly (readonly Vec2[])[] = [],
): { area: number; volume: number } | null {
  const whole = ceilingLayers(model, slab)[0];
  if (!whole) return null;
  const { layers, inner } = openedCeiling(model, slab, [...(slab.holes ?? []), ...holes]);
  const cuts = inner.flatMap(planePolygon);
  const net = (pts: readonly Vec3[]) =>
    area2(pts) - (cuts.length ? polygonsArea(intersectPolys(planePolygon(pts), cuts)) : 0);
  const volume = layers
    .flatMap((l) => l.solids)
    .reduce(
      (v, s) => v + ((net(s.bottom) + net(s.top)) / 2) * Math.abs((s.top[0]?.z ?? 0) - (s.bottom[0]?.z ?? 0)),
      0,
    );
  const bottom = layers.find((l) => l.z0 === whole.z0)?.bottom ?? [];
  return { area: polygonsArea(bottom) - polygonsArea(intersectPolys(bottom, cuts)), volume };
}
