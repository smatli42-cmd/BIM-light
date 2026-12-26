// Výplň vlastní značky předmětu pod vyšším kusem: odečte se to, co ji zakrývá.
import { difference, intersectPolys, keyhole, unionAll, type PlanePolygon } from '../covering/polygon.ts';
import type { Primitive } from '../drawing/primitives.ts';
import type { CoverPart } from './types.ts';

type Fill = Extract<Primitive, { kind: 'fill' }>;

function without(area: readonly PlanePolygon[], part: CoverPart): PlanePolygon[] {
  const [outer, ...holes] = part.rings;
  if (!outer) return [...area];
  const rest = difference(area, [outer]);
  if (!holes.length) return rest;
  const through = intersectPolys(
    area,
    holes.map((h) => ({ outer: h, holes: [] })),
  );
  return unionAll(rest, through);
}

/** Viditelné části výplně; nezakrytá zůstane beze změny. */
export function visibleFill(p: Fill, parts: readonly CoverPart[]): Fill[] {
  if (!parts.length) return [p];
  let area: PlanePolygon[] = [{ outer: p.polygon, holes: [] }];
  for (const part of parts) area = without(area, part);
  return area.map((a) => ({ ...p, polygon: keyhole(a) }));
}
