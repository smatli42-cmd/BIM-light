// Stavba v situaci (navrh-situace 6.7): půdorys všech podlaží jako jedna plocha, otočený podle natočení projektu, číslo
// objektu a výška ±0,000. Vše se počítá z modelu (základ 4).
import { unionRings, type PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { houseShape } from '../terrain/house-place.ts';
import { isPlaced, toJtsk } from '../terrain/place.ts';
import type { JtskPoint } from '../terrain/types.ts';
import { boxOf, houseToPlan, type PlanBox, type PlanFrame } from './frame.ts';

export interface SiteHouse {
  readonly outlines: readonly (readonly Vec2[])[];
  readonly box: PlanBox;
  /** Střed největší plochy – místo popisu. */
  readonly center: Vec2;
}

/** Číslo hlavního stavebního objektu. */
export const HOUSE_NUMBER = 'SO 01';

const compute = (m: Model, g: PlanFrame): SiteHouse | null => {
  const shape = houseShape(m);
  // Rozestavěný dům bez uzavřených stěn: aspoň stopa stěn.
  const rings = shape.places.length ? shape.places.map((p) => p.ring) : shape.walls;
  const polys: PlanePolygon[] = rings.length ? unionRings(rings) : [];
  const outlines = polys.map((p) => p.outer.map((q) => houseToPlan(g, q)));
  const size = (b: PlanBox | null) => (b ? (b.max.x - b.min.x) * (b.max.y - b.min.y) : 0);
  const big = outlines.map(boxOf).reduce((a, b) => (size(b) > size(a) ? b : a), null);
  const box = boxOf(outlines.flat());
  if (!big || !box) return null;
  const mid = (b: PlanBox) => ({ x: (b.min.x + b.max.x) / 2, y: (b.min.y + b.max.y) / 2 });
  return { outlines, box, center: mid(big) };
};

const memo = new WeakMap<object, { shape: unknown; house: SiteHouse | null }>();

/** Stavba v souřadnicích situace (`g` = natočení pohledu, chybí = sever nahoře); bez stěn null. */
export function siteHouse(m: Model, g: PlanFrame = m.project.georef): SiteHouse | null {
  const shape = houseShape(m);
  const known = memo.get(g);
  if (known?.shape === shape) return known.house;
  const house = compute(m, g);
  memo.set(g, { shape, house });
  return house;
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
