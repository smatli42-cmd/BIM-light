// Vrstva desky kolem zkoseného základu (návrh základů 3.7): bok vrstvy jde po zkosení. Ostatní vrstvy zůstanou svislé
// pásy (slice.ts).
import { difference, planePolygon } from '../covering/polygon.ts';
import { loftAt, lofts, type Loft } from '../footing/loft.ts';
import type { Vec2 } from '../geometry/vec.ts';
import type { TaperCutter } from './footing-solids.ts';
import { levels } from './slice.ts';

const EPS = 0.01;
const footprintAt = (c: TaperCutter, z: number): readonly Vec2[] => {
  if (!c.upper) return c.footprint;
  const at = (outer: readonly Vec2[]) => [{ outer, holes: [] }];
  const l = { z0: c.bottom, z1: c.top, shape: at(c.footprint), top: at(c.upper) };
  return loftAt(l, z)[0]?.outer ?? c.footprint;
};

/** Tělesa vrstvy se zkosenými boky; null = zkosený základ vrstvou neprochází. */
export function taperedLayer(
  outline: readonly Vec2[],
  z0: number,
  z1: number,
  cutters: readonly TaperCutter[],
): Loft[] | null {
  if (!cutters.some((c) => c.upper && c.bottom < z1 - EPS && c.top > z0 + EPS)) return null;
  const base = planePolygon(outline);
  const zs = levels(z0, z1, cutters);
  return zs.slice(1).flatMap((b, i) => {
    const a = zs[i] as number;
    const at = cutters.filter((c) => c.bottom <= a + EPS && c.top >= b - EPS);
    return lofts(a, b, (z) =>
      difference(
        base,
        at.map((c) => footprintAt(c, z)),
      ),
    );
  });
}
