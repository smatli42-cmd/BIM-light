// Části obkládané plochy s vlastním počátkem spárořezu (rozhodnutí uživatele 2026-12-07 / 2): každá souvislá
// část líce – výšková zóna, kus oddělený otvorem, plocha přes zóny i její kusy – má vlastní křížek a vlastní
// zarovnání. Klíč části = klíč líce / plochy + `/část` (např. `W:ref/r0z1p0`, `W:ref#p1/p0`); posun bez
// vlastního klíče části se bere z klíče líce (starší soubory, posun celé stěny naráz).
import type { Vec2 } from '../geometry/index.ts';
import { polygonsArea, type PlanePolygon } from './polygon.ts';
import type { CoveringSurface } from './surface-types.ts';
import { bounds } from './tiling.ts';

/** Kus menší než tato plocha (mm²) je šum ořezu, přidá se k největší části. */
const SLIVER = 100;

/** Souvislé části plochy (mnohoúhelníky s dírami jsou už souvislé) seřazené zleva a zdola. */
export function surfaceParts(polys: readonly PlanePolygon[]): PlanePolygon[][] {
  const big = polys.filter((p) => polygonsArea([p]) >= SLIVER);
  if (big.length <= 1) return polys.length ? [[...polys]] : [];
  const parts = big
    .map((p) => ({ p, b: bounds([p]) }))
    .sort((a, b) => a.b.u0 - b.b.u0 || a.b.v0 - b.b.v0)
    .map((x) => [x.p]);
  const largest = parts.reduce((a, b) => (polygonsArea(b) > polygonsArea(a) ? b : a));
  for (const p of polys) if (polygonsArea([p]) < SLIVER) largest.push(p);
  return parts;
}

/** Označení části v ploše: zóna `r{úsek}z{zóna}p{k}`, plocha přes zóny `p{k}`. */
export const partId = (s: CoveringSurface, k: number): string =>
  s.region ? `p${k}` : `r${s.run ?? 0}z${s.zone ?? 0}p${k}`;

/** Klíč posunu části. */
export const partKey = (base: string, part: string): string => `${base}/${part}`;

/** Rozklad klíče posunu: líc nebo plocha (`base`) a část. */
export function splitPartKey(key: string): { base: string; part?: string } {
  const i = key.indexOf('/');
  return i < 0 ? { base: key } : { base: key.slice(0, i), part: key.slice(i + 1) };
}

/** Část, do které padne bod `at` (nejhlouběji uvnitř obálky, při shodě větší); jinak nejbližší. */
export function partAt<T extends { readonly polygons: readonly PlanePolygon[] }>(
  list: readonly T[],
  at: Vec2,
): T | undefined {
  let best: { t: T; score: number; area: number } | undefined;
  for (const t of list) {
    const b = bounds(t.polygons);
    const depth = Math.min(at.x - b.u0, b.u1 - at.x, at.y - b.v0, b.v1 - at.y);
    const area = polygonsArea(t.polygons);
    const better =
      !best || depth > best.score + 1e-6 || (Math.abs(depth - best.score) <= 1e-6 && area > best.area);
    if (better) best = { t, score: depth, area };
  }
  return best?.t;
}
