// Světlá výška místnosti s víc výškami slovem (podhledy, rozhodnutí 2): nejmenší, u více výšek rozsah; převažující výška
// podle plochy jako doplňující údaj. Jeden zdroj pro razítko, výkaz, panel i dotazy.
import { polygonsArea } from '../covering/polygon.ts';
import type { RoomHeights } from './zones.ts';

const mm = (v: number) => String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g, ' ');

/** Má místnost víc světlých výšek (po zaokrouhlení na mm)? */
export const hasMoreHeights = (h: RoomHeights): boolean => Math.round(h.highest) > Math.round(h.clear);

/** Světlá výška: „2 650“, u více výšek „2 400–2 800“. */
export const clearHeightRange = (h: RoomHeights): string =>
  hasMoreHeights(h) ? `${mm(h.clear)}–${mm(h.highest)}` : mm(h.clear);

/** Výška, kterou má největší část plochy místnosti, a její podíl (0–1). */
export function prevailingHeight(h: RoomHeights): { readonly height: number; readonly share: number } {
  const byHeight = new Map<number, number>();
  let total = 0;
  for (const z of h.zones) {
    const [key, area] = [Math.round(z.height), polygonsArea(z.polygons)];
    byHeight.set(key, (byHeight.get(key) ?? 0) + area);
    total += area;
  }
  const [best] = [...byHeight].sort((a, b) => b[1] - a[1]);
  return best && total > 0 ? { height: best[0], share: best[1] / total } : { height: h.clear, share: 1 };
}
