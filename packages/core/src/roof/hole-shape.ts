// Tvar svislého otvoru ve střeše (nález ze skutečného projektu, vydání 5 / 6b): řezy po hranách umí jen konvexní
// obrys, proto se vykousnutý obrys (T, L) rozdělí na konvexní kusy. Dřív se bral jeho obal a boky vyšly šikmé.
import { convexOf } from '../cutout/plate.ts';
import type { Vec2 } from '../geometry/index.ts';
import { signedArea } from '../slab/geometry.ts';
import { convexHull } from '../wall-roof/section.ts';

export interface HoleShape {
  /** Skutečný obrys proti směru hodin. */
  readonly outline: readonly Vec2[];
  /** Konvexní kusy, které ho přesně vyplní (u konvexního otvoru jeden). */
  readonly parts: readonly (readonly Vec2[])[];
}

/** Menší rozdíl ploch (mm²) je zaokrouhlení. */
const SAME = 1;

const area = (r: readonly Vec2[]) => Math.abs(signedArea(r));

/** Tvar otvoru; null = obrys bez plochy. */
export function holeShape(points: readonly Vec2[]): HoleShape | null {
  const hull = convexHull(points);
  if (hull.length < 3 || area(hull) <= SAME) return null;
  const whole = { outline: hull, parts: [hull] };
  if (area(hull) - area(points) < SAME) return whole;
  const outline = signedArea(points) < 0 ? [...points].reverse() : [...points];
  const parts = convexOf(outline).filter((p) => p.length >= 3 && area(p) > SAME);
  // Obrys, který se sám protíná (jen ze staršího souboru), rozdělit nejde – platí obal jako dřív.
  const sum = parts.reduce((s, p) => s + area(p), 0);
  return Math.abs(sum - area(outline)) < SAME ? { outline, parts } : whole;
}
