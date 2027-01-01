// Výška místnosti ke konstrukci (návrh podhledů P2): spodní líc desky, která místnost aspoň z poloviny kryje
// (nejnižší z nich – nosný strop, skladba podlahy nad ním se nepočítá zvlášť). Platí jen u výchozího vršku
// místnosti; vršek zadaný uživatelem (pevná výška, deska, jiné podlaží) zůstává, jak je.
import { intersectPolys, polygonsArea, type PlanePolygon } from '../covering/polygon.ts';
import type { Id } from '../ids/index.ts';
import type { HeightTop } from '../model/height.ts';
import type { Model, Status, VariantRef } from '../model/types.ts';
import { boundingStatuses } from '../room/bounding.ts';
import { DEFAULT_ROOM_TOP, ROOM_BOUNDARY_HEIGHT } from '../room/types.ts';
import { slabLevels } from '../slab/geometry.ts';
import { allSlabs } from '../slab/queries.ts';
import type { Slab } from '../slab/types.ts';

/** Podíl plochy, který musí deska krýt, aby byla stropem místnosti. */
export const COVER = 0.5;

export interface Below {
  readonly storeyId: Id;
  readonly status: Status;
  readonly variant: VariantRef;
}

export const isDefaultTop = (t: HeightTop): boolean =>
  t.kind === 'storey' &&
  DEFAULT_ROOM_TOP.kind === 'storey' &&
  t.storeys === DEFAULT_ROOM_TOP.storeys &&
  t.offset === 0;

const sameVariant = (v: VariantRef, r: VariantRef) =>
  v.kind === 'main' || (r.kind === 'variant' && v.setId === r.setId && v.variantId === r.variantId);

/** Zvětšená obálka ploch – desky mimo ni průnik nepotřebují. */
function near(polys: readonly PlanePolygon[]): (outline: readonly { x: number; y: number }[]) => boolean {
  const pts = polys.flatMap((p) => p.outer);
  const [x0, x1] = [Math.min(...pts.map((p) => p.x)), Math.max(...pts.map((p) => p.x))];
  const [y0, y1] = [Math.min(...pts.map((p) => p.y)), Math.max(...pts.map((p) => p.y))];
  return (o) =>
    o.some((p) => p.x > x0) && o.some((p) => p.x < x1) && o.some((p) => p.y > y0) && o.some((p) => p.y < y1);
}

/** Desky budovy nad plochami, výš než hranice místnosti nad podlahou `floor`, od nejnižší. */
export function slabsOver(
  model: Model,
  of: Below,
  polys: readonly PlanePolygon[],
  floor: number,
): { readonly slab: Slab; readonly bottom: number; readonly top: number }[] {
  const inBox = near(polys);
  const statuses = boundingStatuses(of.status);
  const buildingId = model.storeys[of.storeyId]?.buildingId;
  return allSlabs(model)
    .filter((s) => statuses.includes(s.status) && sameVariant(s.variant, of.variant))
    .filter((s) => model.storeys[s.storeyId]?.buildingId === buildingId && inBox(s.outline))
    .map((slab) => ({ slab, ...slabLevels(model, slab) }))
    .filter((x) => x.bottom > floor + ROOM_BOUNDARY_HEIGHT)
    .sort((a, b) => a.bottom - b.bottom);
}

/**
 * Spodní líc stropu nad plochami (mm nad ±0,000), nebo null, když je žádná deska dost nekryje. Hledá se od výšky
 * hranic místnosti nad podlahou `floor` po úroveň `limit` (podlaží nad); deska na vyšším podlaží stropem není.
 */
export function slabAbove(
  model: Model,
  of: Below,
  polys: readonly PlanePolygon[],
  floor: number,
  limit: number,
): number | null {
  const total = polygonsArea(polys);
  if (total < 1) return null;
  const low = slabsOver(model, of, polys, floor).find(({ slab, bottom }) => {
    if (bottom >= limit) return false;
    const cover = intersectPolys(polys, [{ outer: slab.outline, holes: slab.holes ?? [] }]);
    return polygonsArea(cover) >= total * COVER;
  });
  return low?.bottom ?? null;
}
