// Digestoř a horní skříňka téže sestavy (menu nábytku, etapa 6): řada má horní skříňky i nad varnou deskou, digestoř
// tam do jedné z nich narazí. Jen upozorní, kterou vyjmout; nic nebrání (vestavná digestoř ve skříňce je běžná).
import { boxOutline, cabinetBox, cabinetFrame } from '../cabinet/frame.ts';
import type { Cabinet } from '../cabinet/types.ts';
import { intersectPolys, planePolygon, polygonsArea } from '../covering/polygon.ts';
import { itemOutline, itemShape } from '../item/frame.ts';
import type { Item } from '../item/types.ts';
import type { Model } from '../model/types.ts';
import { assemblyMembers, cabinetHeights } from './members.ts';
import type { FurnitureAssembly } from './types.ts';

/** Dotyk není náraz: výška (mm) a plocha v půdorysu (mm²). */
const TOL = 2;
const MIN_AREA = 2500;

/** Kusy sestavy, do kterých digestoř zasahuje. */
export function hoodBlockers(m: Model, a: FurnitureAssembly, hood: Item): Cabinet[] {
  const z0 = (m.storeys[hood.storeyId]?.elevation ?? 0) + hood.elevation;
  const z1 = z0 + (itemShape(m, hood)?.height ?? 0);
  const plan = planePolygon(itemOutline(m, hood));
  return assemblyMembers(m, a).filter((c) => {
    const h = cabinetHeights(m, c);
    if (c.shared || Math.min(z1, h.z1) - Math.max(z0, h.z0) <= TOL) return false;
    const ring = boxOutline(cabinetFrame(m, c), cabinetBox(c));
    return polygonsArea(intersectPolys(plan, planePolygon(ring))) > MIN_AREA;
  });
}
