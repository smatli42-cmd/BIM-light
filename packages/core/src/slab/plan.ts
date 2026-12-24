// Půdorys desky jako plocha: obrys minus ostrovy a otvory v desce, které ji prořízne (řez, 3D, napojení).
import { difference, planePolygon, type PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { Slab } from './types.ts';

export function slabPlan(model: Model, slab: Slab): PlanePolygon[] {
  return difference(planePolygon(slab.outline), slabCutRings(model, slab));
}

/** Obrysy, které desku prořežou: ostrovy a otvory v desce. */
export function slabCutRings(model: Model, slab: Slab): (readonly Vec2[])[] {
  const cuts = Object.values(model.slabOpenings)
    .filter((o) => o.hostIds.includes(slab.id))
    .map((o) => o.outline);
  return [...(slab.holes ?? []), ...cuts];
}
