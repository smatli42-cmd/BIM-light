// Geometrie otvoru v desce: překryv obrysů (které desky otvor prořízne) a čistá plocha desky.
import { clipRect, difference, planePolygon, polygonsArea } from '../covering/polygon.ts';
import { cross, sub, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { slabPlan } from '../slab/plan.ts';
import { allSlabs } from '../slab/queries.ts';
import type { Slab } from '../slab/types.ts';
import type { SlabOpening } from './types.ts';

const edges = (p: readonly Vec2[]) => p.map((a, i) => [a, p[(i + 1) % p.length] as Vec2] as const);

function properCross(a: Vec2, b: Vec2, c: Vec2, d: Vec2): boolean {
  const d1 = cross(sub(b, a), sub(c, a));
  const d2 = cross(sub(b, a), sub(d, a));
  const d3 = cross(sub(d, c), sub(a, c));
  const d4 = cross(sub(d, c), sub(b, c));
  return d1 * d2 < 0 && d3 * d4 < 0;
}

/** Mají dva mnohoúhelníky společnou plochu? (vrchol uvnitř druhého nebo křížení hran) */
export function polygonsOverlap(p: readonly Vec2[], q: readonly Vec2[]): boolean {
  if (p.some((v) => pointInPolygon(v, q)) || q.some((v) => pointInPolygon(v, p))) return true;
  return edges(p).some(([a, b]) => edges(q).some(([c, d]) => properCross(a, b, c, d)));
}

/** Prořízne otvor desku? Pouhý dotyk hranou se nepočítá (na žádné straně desky). */
export const cutsSlab = (s: Slab, outline: readonly Vec2[]): boolean =>
  polygonsOverlap(s.outline, outline) && polygonsArea(clipRect(planePolygon(s.outline), outline)) > 1;

/** Desky podlaží (hlavní model), které obrys otvoru zasáhne – nosná deska i podlaha. */
export function slabsUnder(model: Model, storeyId: Id, outline: readonly Vec2[]): Slab[] {
  return allSlabs(model).filter(
    (s) => s.storeyId === storeyId && s.variant.kind === 'main' && cutsSlab(s, outline),
  );
}

export const allSlabOpenings = (model: Model): SlabOpening[] => Object.values(model.slabOpenings);

/** Otvory, které desku prořezávají. */
export const slabOpeningsOf = (model: Model, slabId: Id): SlabOpening[] =>
  allSlabOpenings(model).filter((o) => o.hostIds.includes(slabId));

/** Plocha té části otvoru, která leží v desce (průnik s obrysem desky bez ostrovů), mm² – revize 18-1. */
export function openingAreaIn(s: Slab, o: SlabOpening): number {
  if (o.outline.length < 3) return 0;
  return polygonsArea(clipRect(difference(planePolygon(s.outline), s.holes ?? []), o.outline));
}

/** Plocha desky zabraná všemi otvory dohromady (mm²); překryv se počítá jednou (fronta R1204-5). */
export function openingsAreaIn(s: Slab, openings: readonly SlabOpening[]): number {
  const full = difference(planePolygon(s.outline), s.holes ?? []);
  const rings = openings.filter((o) => o.outline.length >= 3).map((o) => o.outline);
  const rest = difference(full, rings);
  return polygonsArea(full) - polygonsArea(rest);
}

/**
 * Čistá plocha desky bez otvorů (mm²): obrys minus ostrovy a ta část každého otvoru, která v desce leží.
 * Otvor přes dvě desky nebo přes okraj se odečte jen svou částí; překryv dvou otvorů jen jednou (revize 18-1).
 */
export function slabNetArea(model: Model, s: Slab): number {
  return polygonsArea(slabPlan(model, s));
}
