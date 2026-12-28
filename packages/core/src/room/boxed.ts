// Mnohoúhelník s obálkou: „leží bod uvnitř?“ se u vzdálených ploch rozhodne bez průchodu hran (fronta 26-1).
// Výsledek je vždy stejný jako u pointInPolygon – mimo obálku paprsková metoda vnitřek nikdy nehlásí.
import type { Vec2 } from '../geometry/index.ts';
import { pointInPolygon } from '../selection/pick.ts';

export interface Boxed {
  readonly poly: readonly Vec2[];
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

/** Rezerva obálky (mm) na zaokrouhlení souřadnic průsečíku s hranou. */
const PAD = 1e-3;

export function boxed(poly: readonly Vec2[]): Boxed {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const p of poly) {
    x0 = Math.min(x0, p.x);
    y0 = Math.min(y0, p.y);
    x1 = Math.max(x1, p.x);
    y1 = Math.max(y1, p.y);
  }
  return { poly, x0: x0 - PAD, y0: y0 - PAD, x1: x1 + PAD, y1: y1 + PAD };
}

export const insideBoxed = (p: Vec2, b: Boxed): boolean =>
  p.x >= b.x0 && p.x <= b.x1 && p.y >= b.y0 && p.y <= b.y1 && pointInPolygon(p, b.poly);

/** Leží bod v některém z mnohoúhelníků? */
export const insideAny = (p: Vec2, list: readonly Boxed[]): boolean => list.some((b) => insideBoxed(p, b));

/** Překrývají se obálky? (levné vyřazení před průnikem ploch) */
export const overlaps = (a: Boxed, b: Boxed): boolean =>
  a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
