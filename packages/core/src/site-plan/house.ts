// Stavba v situaci (navrh-situace 6.7): půdorys všech podlaží jako jedna plocha, otočený podle natočení projektu, číslo
// objektu a výška ±0,000. Vše se počítá z modelu (základ 4).
import { unionRings, type PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { houseShape } from '../terrain/house-place.ts';
import { isPlaced, toJtsk } from '../terrain/place.ts';
import type { JtskPoint } from '../terrain/types.ts';
import { boxOf, houseToPlan, type PlanBox } from './frame.ts';

export interface SiteHouse {
  readonly outlines: readonly (readonly Vec2[])[];
  readonly box: PlanBox;
  /** Střed největší plochy – místo popisu. */
  readonly center: Vec2;
}

/** Číslo hlavního stavebního objektu; vlastní číslování objektů přijde s výkresy C.2 a C.3. */
export const HOUSE_NUMBER = 'SO 01';

const compute = (m: Model): SiteHouse | null => {
  const shape = houseShape(m);
  // Rozestavěný dům bez uzavřených stěn: aspoň stopa stěn.
  const rings = shape.places.length ? shape.places.map((p) => p.ring) : shape.walls;
  const polys: PlanePolygon[] = rings.length ? unionRings(rings) : [];
  const g = m.project.georef;
  const outlines = polys.map((p) => p.outer.map((q) => houseToPlan(g, q)));
  const size = (b: PlanBox | null) => (b ? (b.max.x - b.min.x) * (b.max.y - b.min.y) : 0);
  const big = outlines.map(boxOf).reduce((a, b) => (size(b) > size(a) ? b : a), null);
  const box = boxOf(outlines.flat());
  if (!big || !box) return null;
  const mid = (b: PlanBox) => ({ x: (b.min.x + b.max.x) / 2, y: (b.min.y + b.max.y) / 2 });
  return { outlines, box, center: mid(big) };
};

let last: { shape: unknown; georef: unknown; house: SiteHouse | null } | null = null;

/** Stavba v souřadnicích situace; bez stěn null. */
export function siteHouse(m: Model): SiteHouse | null {
  const [shape, georef] = [houseShape(m), m.project.georef];
  if (last?.shape !== shape || last.georef !== georef) last = { shape, georef, house: compute(m) };
  return last.house;
}

/** Nadmořská výška ±0,000 („244,05“); projekt bez výšky null. */
export const zeroLevel = (m: Model): string | null => {
  const z = m.project.georef.elevationBpv;
  return z ? z.toFixed(3).replace(/0$/, '').replace('.', ',') : null;
};

/** Střed stavby v S-JTSK (bez stěn počátek projektu) = výchozí střed výřezu podkladů; projekt bez polohy null. */
export function siteCenter(m: Model): JtskPoint | null {
  const g = m.project.georef;
  if (!isPlaced(g)) return null;
  const b = houseShape(m).box;
  const [e, n] = toJtsk(g, b ? { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 } : { x: 0, y: 0 });
  return [Math.round(e * 100) / 100, Math.round(n * 100) / 100];
}
