// Množinové operace knihovny polygon-clipping odolné vůči téměř shodným souřadnicím (299,9999999 × 300 –
// knihovna pak občas spadne). Kde operace projde, je výsledek stejný jako z knihovny. Jádro volá knihovnu jen
// přes tento soubor (RD-53: šikmá stěna shodila celý 3D pohled).
import pc, { type Geom, type MultiPolygon, type Pair } from 'polygon-clipping';
import SplayTree from 'splaytree';
import { guardTree } from './tree-guard.ts';

guardTree(SplayTree.prototype);

export type ClipOp = (a: MultiPolygon, ...b: MultiPolygon[]) => MultiPolygon;
type GeomOp = (a: Geom, ...b: Geom[]) => MultiPolygon;

const isPair = (g: unknown): g is Pair => Array.isArray(g) && typeof g[0] === 'number';

/** Souřadnice zaokrouhlené na 1/k mm (mnohoúhelník i seznam mnohoúhelníků). */
function snapped<T>(g: T, k: number): T {
  if (isPair(g)) return [Math.round(g[0] * k) / k, Math.round(g[1] * k) / k] as T;
  return (g as readonly unknown[]).map((x) => snapped(x, k)) as T;
}

/** Souřadnice bližší než tohle (mm) jsou táž souřadnice s chybou výpočtu. */
const SAME = 1e-7;

const near = (v: number, w: number) => v !== w && Math.abs(v - w) < SAME;

/** Obrys, jehož vodorovné a svislé hrany nejsou o šum šikmé; nejsou-li takové, vrátí ho beze změny. */
function levelRing(r: readonly Pair[]): readonly Pair[] {
  const n = r.length;
  const last = r[n - 1];
  if (!last) return r;
  let out: Pair[] | null = null;
  let prev = last;
  for (let i = 0; i < n; i++) {
    const p = r[i] as Pair;
    if (near(p[0], prev[0]) || near(p[1], prev[1])) {
      out ??= [...r];
      out[i] = [near(p[0], prev[0]) ? prev[0] : p[0], near(p[1], prev[1]) ? prev[1] : p[1]];
    }
    prev = out?.[i] ?? p;
  }
  return out ?? r;
}

/**
 * Hrana, jejíž konce se po otočení nebo posunu liší o šum výpočtu (1e-12 mm), je pro knihovnu šikmá a průnik se
 * šikmou hranou na ní tiše ztratí celý kus (bok skříně za nárožím střechy; až 5 % náhodných obdélníků). Srovnají se
 * jen takové hrany, tvary bez šumu zůstanou do bitu stejné.
 */
export function levelled<G extends Geom>(g: G): G {
  if (isPair((g as readonly unknown[])[0])) return levelRing(g as unknown as readonly Pair[]) as unknown as G;
  let same = true;
  const next = (g as readonly unknown[]).map((x) => {
    const y = levelled(x as G);
    same &&= y === x;
    return y;
  });
  return same ? g : (next as unknown as G);
}

/** Pro jednu osu: která hodnota se nahradí sousední (skoro stejnou). */
function twinsOf(values: readonly number[]): Map<number, number> {
  const sorted = [...new Set(values)].sort((a, b) => a - b);
  const out = new Map<number, number>();
  let first = sorted[0] as number;
  sorted.forEach((v, i) => {
    if (i && v - (sorted[i - 1] as number) < SAME) out.set(v, first);
    else first = v;
  });
  return out;
}

/**
 * Vstupy se sjednocenými skoro stejnými souřadnicemi; nejsou-li takové, vrátí je beze změny. Rohy lišící se
 * o miliardtiny mm umí knihovnu navždy zacyklit a to zachytit nejde (RD-56). Není v `robust` pro všechny:
 * sjednocení o zlomky mění dělení čar v kresbě (zlaté snímky).
 */
export function welded<G extends Geom>(geoms: readonly G[]): readonly G[] {
  const [xs, ys]: [number[], number[]] = [[], []];
  const collect = (g: unknown): void => {
    if (isPair(g)) {
      xs.push(g[0]);
      ys.push(g[1]);
    } else for (const x of g as readonly unknown[]) collect(x);
  };
  collect(geoms);
  const [tx, ty] = [twinsOf(xs), twinsOf(ys)];
  if (!tx.size && !ty.size) return geoms;
  const fix = <T>(g: T): T =>
    (isPair(g) ? [tx.get(g[0]) ?? g[0], ty.get(g[1]) ?? g[1]] : (g as readonly unknown[]).map(fix)) as T;
  return geoms.map(fix);
}

/**
 * Při chybě zkusí vstupy přichycené na 0,01 mm, pak na 0,1 mm, nakonec 0,001, 0,5 a 1 mm (RD-40: šikmá hrana,
 * která se po přichycení posune přes sousední bod, padala i podruhé), nakonec tvary po jednom. Nepomůže-li nic,
 * vyhodí původní chybu.
 */
export function robust<G extends Geom>(
  op: (a: G, ...b: G[]) => MultiPolygon,
  a0: G,
  ...b0: G[]
): MultiPolygon {
  const [a, b] = [levelled(a0), b0.map(levelled)];
  try {
    return op(a, ...b);
  } catch (e) {
    for (const k of [100, 10, 1000, 2, 1])
      try {
        return op(snapped(a, k), ...b.map((x) => snapped(x, k)));
      } catch {
        // další přesnost
      }
    // Mnoho překrytých tvarů najednou: operace po jednom dá totéž a každý krok je jednodušší (RD-93).
    const [first, ...rest] = b;
    if (first && rest.length) return rest.reduce((m, x) => robust(op, m as G, x), robust(op, a, first));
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
  xor: safe(pc.xor),
};
