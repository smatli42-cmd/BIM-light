// Těleso části základu a sloučený obrys těles.
import { unionAll, unionRings, type PlanePolygon } from '../covering/polygon.ts';
import type { Id } from '../ids/index.ts';
import { loftAt, lofts, type Loft } from './loft.ts';
import { cleanRing, isSlit } from './rings.ts';
import type { FootingPart } from './types.ts';

/** Těleso části základu mezi `z0` a `z1` (mm nad ±0,000): svislý hranol, u zkosené části s jiným horním obrysem `top`. */
export interface FootingBody extends Loft {
  readonly footingId: Id;
  readonly part: FootingPart;
}

/** Těleso téže části s jiným tvarem. */
export const bodyWith = ({ footingId, part }: FootingBody, l: Loft): FootingBody => ({
  footingId,
  part,
  z0: l.z0,
  z1: l.z1,
  shape: l.shape,
  ...(l.top && { top: l.top }),
});

/** Obrys těles mezi výškami `z0` a `z1` jako kusy s rovnými boky. */
export function mergedLofts(bodies: readonly FootingBody[], z0: number, z1: number): Loft[] {
  if (!bodies.some((b) => b.top)) return [{ z0, z1, shape: mergedOutline(bodies) }];
  return lofts(z0, z1, (z) =>
    mergedOutline(bodies.map((b) => ({ shape: loftAt(b, z) }))).map((p) => ({
      ...p,
      holes: p.holes.filter((h) => !isSlit(h)),
    })),
  );
}

/** Sloučený obrys těles (jedna plocha z dílů, i s dírami). */
export function mergedOutline(bodies: readonly Pick<FootingBody, 'shape'>[]): PlanePolygon[] {
  const all = bodies.flatMap((b) => b.shape);
  const plain = unionRings(all.filter((p) => !p.holes.length).map((p) => p.outer));
  const merged = all.filter((p) => p.holes.length).reduce((acc, p) => unionAll(acc, [p]), plain);
  return merged.map((p) => ({ outer: cleanRing(p.outer), holes: p.holes.map((h) => cleanRing(h)) }));
}
