// Úsečky v pruzích podle jedné souřadnice (silueta sítě, navrh-3d-tvary 5.3): zvlněná síť (sken, import) má desítky tisíc
// krátkých úseček a každá se potkává jen s pár sousedními. Porovnávat všechny se všemi trvalo i minuty (T1-1).
import { at } from './types.ts';

/** Úsečka v mřížce: a → b, `m` = kolikrát (oblast leží vlevo). */
export interface GridSeg {
  readonly ax: number;
  readonly ay: number;
  readonly bx: number;
  readonly by: number;
  readonly m: number;
}

export type Axis = 'x' | 'y';

/** Obálky úseček v jedné souřadnici. */
export interface Extents {
  readonly lo: Float64Array;
  readonly hi: Float64Array;
}

export function extents(segs: readonly GridSeg[], axis: Axis): Extents {
  const [lo, hi] = [new Float64Array(segs.length), new Float64Array(segs.length)];
  const x = axis === 'x';
  for (let i = 0; i < segs.length; i++) {
    const s = at(segs, i);
    const a = x ? s.ax : s.ay;
    const b = x ? s.bx : s.by;
    lo[i] = a < b ? a : b;
    hi[i] = a < b ? b : a;
  }
  return { lo, hi };
}

/** Pruhy stejné šířky: v každém čísla úseček, které do něj zasahují (vzestupně). */
export interface Stripes {
  readonly of: (v: number) => number;
  readonly lists: readonly (readonly number[])[];
}
/** Nejvýš pruhů. */
const MAX_STRIPES = 4096;

export function stripes({ lo, hi }: Extents): Stripes {
  let [from, to, sum] = [Infinity, -Infinity, 0];
  for (let i = 0; i < lo.length; i++) {
    from = Math.min(from, at(lo, i));
    to = Math.max(to, at(hi, i));
    sum += at(hi, i) - at(lo, i);
  }
  // Pruh široký jako průměrná úsečka: každá je zapsaná v průměru ve dvou.
  const width = Math.max(1, sum / lo.length, (to - from) / MAX_STRIPES);
  const count = lo.length ? Math.floor((to - from) / width) + 1 : 1;
  const of = (v: number) => Math.min(count - 1, Math.max(0, Math.floor((v - from) / width)));
  const lists = Array.from({ length: count }, (): number[] => []);
  for (let i = 0; i < lo.length; i++) {
    const last = of(at(hi, i));
    for (let k = of(at(lo, i)); k <= last; k++) at(lists, k).push(i);
  }
  return { of, lists };
}

/** Pořadí čísla `i` ve vzestupném seznamu. */
function placeOf(list: readonly number[], i: number): number {
  let [a, b] = [0, list.length];
  while (a < b) {
    const c = (a + b) >> 1;
    if (at(list, c) < i) a = c + 1;
    else b = c;
  }
  return a;
}

/** Další úsečky (seřazené zleva), jejichž obálka se do jednoho dílku potkává s obálkou úsečky `i`; vzestupně. */
export function neighbours(x: Extents, y: Extents, rows: Stripes, i: number): number[] {
  const [y0, y1, right] = [at(y.lo, i) - 1, at(y.hi, i) + 1, at(x.hi, i) + 1];
  const [first, last] = [rows.of(y0), rows.of(y1)];
  const out: number[] = [];
  for (let k = first; k <= last; k++) {
    const list = at(rows.lists, k);
    for (let n = placeOf(list, i + 1); n < list.length; n++) {
      const j = at(list, n);
      if (at(x.lo, j) > right) break;
      // Dvojice společná více pruhům se vezme jen v prvním.
      if (at(y.lo, j) > y1 || at(y.hi, j) < y0 || Math.max(first, rows.of(at(y.lo, j))) !== k) continue;
      out.push(j);
    }
  }
  return first === last ? out : out.sort((a, b) => a - b);
}
