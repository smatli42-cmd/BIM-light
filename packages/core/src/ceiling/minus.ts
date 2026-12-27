// Rozdíl ploch s dírami: podhled bez vyšší úrovně, úroveň bez kaslíku.
import { difference, intersectPolys, type PlanePolygon } from '../covering/polygon.ts';

/** Rozdíl ploch, které smí mít díry. */
export function minus(a: readonly PlanePolygon[], b: readonly PlanePolygon[]): PlanePolygon[] {
  if (!a.length || !b.length) return [...a];
  const cut = difference(
    a,
    b.map((p) => p.outer),
  );
  const holes = b.flatMap((p) => p.holes.map((h) => ({ outer: h, holes: [] })));
  return holes.length ? [...cut, ...intersectPolys(a, holes)] : cut;
}
