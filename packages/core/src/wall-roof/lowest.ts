// Překryté střechy (dvě křížící se střechy nad jednou místností): v každém místě platí jen nejnižší líc, jinak
// by se plocha místnosti i podhled počítaly dvakrát (revize 2026-12-24 RV-60, RV-76).
import { difference, intersectPolys, polygonsArea, type PlanePolygon } from '../covering/polygon.ts';
import { aboveLevel } from './prisms.ts';
import type { ZPlane } from './underside.ts';

export interface PlanFace extends ZPlane {
  readonly region: readonly PlanePolygon[];
}

/** Část plochy `area` pod lícem `i`, kde je tento líc nejníž ze všech (stejná výška = platí první). */
export function lowestPart(
  area: readonly PlanePolygon[],
  faces: readonly PlanFace[],
  i: number,
): PlanePolygon[] {
  const f = faces[i] as PlanFace;
  return faces.reduce(
    (left, g, k) => {
      if (k === i || !left.length) return left;
      const both = intersectPolys(left, g.region);
      if (polygonsArea(both) < 1) return left;
      // Druhý líc je níž tam, kde je f − g kladné (u stejné výšky rozhodne pořadí).
      const diff = { a: f.a - g.a, b: f.b - g.b, c: f.c - g.c };
      const under = aboveLevel(both, diff, k < i ? -1e-6 : 1e-6);
      const rest = difference(
        left,
        under.map((q) => q.outer),
      );
      // Dírou v nižší střeše (vikýř, komín) je vidět vyšší líc.
      const seen = under.flatMap((q) => q.holes.map((h) => ({ outer: h, holes: [] })));
      return seen.length ? [...rest, ...intersectPolys(left, seen)] : rest;
    },
    intersectPolys(area, f.region),
  );
}
