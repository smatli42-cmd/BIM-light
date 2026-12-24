// Množinové operace knihovny polygon-clipping odolné vůči téměř shodným souřadnicím (299,9999999 × 300 –
// knihovna pak občas spadne). Kde operace projde, je výsledek stejný jako z knihovny. Jádro volá knihovnu jen
// přes tento soubor (RD-53: šikmá stěna shodila celý 3D pohled).
import pc, { type Geom, type MultiPolygon, type Pair } from 'polygon-clipping';

export type ClipOp = (a: MultiPolygon, ...b: MultiPolygon[]) => MultiPolygon;
type GeomOp = (a: Geom, ...b: Geom[]) => MultiPolygon;

const isPair = (g: unknown): g is Pair => Array.isArray(g) && typeof g[0] === 'number';

/** Souřadnice zaokrouhlené na 1/k mm (mnohoúhelník i seznam mnohoúhelníků). */
function snapped<T>(g: T, k: number): T {
  if (isPair(g)) return [Math.round(g[0] * k) / k, Math.round(g[1] * k) / k] as T;
  return (g as readonly unknown[]).map((x) => snapped(x, k)) as T;
}

/**
 * Při chybě zkusí vstupy přichycené na 0,01 mm, pak na 0,1 mm, nakonec 0,001, 0,5 a 1 mm (RD-40: šikmá hrana,
 * která se po přichycení posune přes sousední bod, padala i podruhé). Nepomůže-li nic, vyhodí původní chybu.
 */
export function robust<G extends Geom>(op: (a: G, ...b: G[]) => MultiPolygon, a: G, ...b: G[]): MultiPolygon {
  try {
    return op(a, ...b);
  } catch (e) {
    for (const k of [100, 10, 1000, 2, 1])
      try {
        return op(snapped(a, k), ...b.map((x) => snapped(x, k)));
      } catch {
        // další přesnost
      }
    throw e;
  }
}

const safe =
  (op: GeomOp): GeomOp =>
  (a, ...b) =>
    robust<Geom>(op, a, ...b);

/** Stejné rozhraní jako knihovna. */
export const polygonClip = {
  union: safe(pc.union),
  intersection: safe(pc.intersection),
  difference: safe(pc.difference),
};
