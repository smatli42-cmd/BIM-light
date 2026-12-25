// Těleso části základu a sloučený obrys těles.
import { unionAll, unionRings, type PlanePolygon } from '../covering/polygon.ts';
import type { Id } from '../ids/index.ts';
import { cleanRing } from './rings.ts';
import type { FootingPart } from './types.ts';

/** Těleso části základu: svislý hranol mezi `z0` a `z1` (mm nad ±0,000). */
export interface FootingBody {
  readonly footingId: Id;
  readonly part: FootingPart;
  readonly z0: number;
  readonly z1: number;
  readonly shape: readonly PlanePolygon[];
}

/** Sloučený obrys těles (jedna plocha z dílů, i s dírami). */
export function mergedOutline(bodies: readonly Pick<FootingBody, 'shape'>[]): PlanePolygon[] {
  const all = bodies.flatMap((b) => b.shape);
  const plain = unionRings(all.filter((p) => !p.holes.length).map((p) => p.outer));
  const merged = all.filter((p) => p.holes.length).reduce((acc, p) => unionAll(acc, [p]), plain);
  return merged.map((p) => ({ outer: cleanRing(p.outer), holes: p.holes.map((h) => cleanRing(h)) }));
}
