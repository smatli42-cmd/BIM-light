// Plochy dílů v půdorysu: průnik a rozdíl s dílem i s jeho otvory.
import { difference, intersectPolys, unionAll, type PlanePolygon } from '../covering/polygon.ts';
import { boxOf, type CoverPart } from './types.ts';

/** Díl jako plocha s otvory. */
export function areaOf(part: Pick<CoverPart, 'rings'>): PlanePolygon[] {
  const [outer, ...holes] = part.rings;
  return outer ? [{ outer, holes }] : [];
}

export const overlap = (area: readonly PlanePolygon[], part: Pick<CoverPart, 'rings'>): PlanePolygon[] =>
  intersectPolys(area, areaOf(part));

/** Plocha bez dílu; otvorem dílu zůstane vidět. */
export function without(
  area: readonly PlanePolygon[],
  { rings: [outer, ...holes] }: Pick<CoverPart, 'rings'>,
): PlanePolygon[] {
  if (!outer) return [...area];
  const rest = difference(area, [outer]);
  if (!holes.length) return rest;
  const through = holes.map((h) => ({ outer: h, holes: [] }));
  return unionAll(rest, intersectPolys(area, through));
}

export const withoutAll = (area: readonly PlanePolygon[], cut: readonly PlanePolygon[]): PlanePolygon[] =>
  cut.reduce<PlanePolygon[]>((rest, p) => without(rest, { rings: [p.outer, ...p.holes] }), [...area]);

/** Plocha jako díl dané výšky. */
export function partOf(p: PlanePolygon, more: Omit<CoverPart, 'rings' | 'box'>): CoverPart {
  return { rings: [p.outer, ...p.holes], box: boxOf(p.outer), ...more };
}
