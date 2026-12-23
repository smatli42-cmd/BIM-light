// Výška a spád terénu v bodě stavby (navrh-teren kap. 4: dotaz `terrain.heightAt`).
import type { Vec2 } from '../geometry/index.ts';
import type { Georeference, Model } from '../model/types.ts';
import { gridBox, gridHeightAt, gridHeights } from './grid.ts';
import { toJtsk, toLocalZ } from './place.ts';
import type { Terrain } from './types.ts';

/** Výška rostlého terénu v bodě S-JTSK (m Bpv); zdroj později v seznamu má přednost, mimo terén null. */
export function heightAtJtsk(t: Terrain, e: number, n: number): number | null {
  for (let i = t.sources.length - 1; i >= 0; i--) {
    const z = gridHeightAt(t.sources[i] as Terrain['sources'][number], e, n);
    if (z !== null) return z;
  }
  return null;
}

/** Výška rostlého terénu v bodě stavby (mm od ±0,000). */
export function heightAtLocal(t: Terrain, g: Georeference, p: Vec2): number | null {
  const z = heightAtJtsk(t, ...toJtsk(g, p));
  return z === null ? null : toLocalZ(g, z);
}

const COMPASS = [
  'k severu',
  'k severovýchodu',
  'k východu',
  'k jihovýchodu',
  'k jihu',
  'k jihozápadu',
  'k západu',
  'k severozápadu',
] as const;

export interface Slope {
  /** Spád v procentech. */
  readonly percent: number;
  /** Kam svah klesá: azimut ve stupních od severu a slovem. */
  readonly azimuth: number;
  readonly toward: (typeof COMPASS)[number];
}

/** Průměrný spád v okolí bodu S-JTSK (rozdíl výšek na ± `reach` m). */
export function slopeAt(t: Terrain, [e, n]: readonly [number, number], reach = 10): Slope | null {
  const [w, x, s, m] = [
    heightAtJtsk(t, e - reach, n),
    heightAtJtsk(t, e + reach, n),
    heightAtJtsk(t, e, n - reach),
    heightAtJtsk(t, e, n + reach),
  ];
  if (w === null || x === null || s === null || m === null) return null;
  const [gx, gy] = [(x - w) / (2 * reach), (m - s) / (2 * reach)];
  const azimuth = ((Math.atan2(-gx, -gy) * 180) / Math.PI + 360) % 360;
  const toward = COMPASS[Math.round(azimuth / 45) % 8] as (typeof COMPASS)[number];
  return { percent: Math.hypot(gx, gy) * 100, azimuth, toward };
}

/** Nejnižší a nejvyšší výška celého terénu (m Bpv); body překryté pozdějším zdrojem se nepočítají. */
export function terrainRange(t: Terrain): { min: number; max: number } | null {
  let [min, max] = [Infinity, -Infinity];
  t.sources.forEach((g, k) => {
    const over = t.sources.slice(k + 1).map(gridBox);
    gridHeights(g).forEach((z, i) => {
      if (Number.isNaN(z)) return;
      const [e, n] = [g.x0 + (i % g.cols) * g.step, g.y0 + Math.floor(i / g.cols) * g.step];
      if (over.some((b) => e >= b.x0 && e <= b.x1 && n >= b.y0 && n <= b.y1)) return;
      min = Math.min(min, z);
      max = Math.max(max, z);
    });
  });
  return min <= max ? { min, max } : null;
}

/** Terén projektu, když existuje. */
export const terrainOf = (m: Model): Terrain | null => m.site?.terrain ?? null;
