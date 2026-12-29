// Obrys oblasti pokryté orientovanými úsečkami (navrh-3d-tvary 5.3): úsečky tvoří uzavřené smyčky, které se smí
// křížit a překrývat (obrys přivrácených ploch sítě). Oblast = místa s kladným počtem oběhů. Úsečky se rozdělí
// v průsečících, zůstanou ty, které mají oblast jen na jedné straně, a spojí se do jednoduchých smyček.
// Počítá se v celočíselné mřížce, takže stejné body jsou opravdu stejné.
import { arranged, keyOf, pointOf, type P } from './segment-split.ts';
import { extents, stripes, type GridSeg } from './segment-stripes.ts';
import { at } from './types.ts';

export type { GridSeg };

/** Úsečky jednoho pruhu za sebou: `a`, `b` = souřadnice, ve které se míjejí, `c`, `d` = ta druhá, `m` = oběh. */
interface Strip {
  readonly a: Float64Array;
  readonly b: Float64Array;
  readonly c: Float64Array;
  readonly d: Float64Array;
  readonly m: Int32Array;
}

function stripOf(own: readonly GridSeg[], steep: boolean): Strip {
  const x = [Float64Array.from(own, (s) => s.ax), Float64Array.from(own, (s) => s.bx)] as const;
  const y = [Float64Array.from(own, (s) => s.ay), Float64Array.from(own, (s) => s.by)] as const;
  const [[a, b], [c, d]] = steep ? [y, x] : [x, y];
  return { a, b, c, d, m: Int32Array.from(own, (s, n) => (at(b, n) > at(a, n) === steep ? s.m : -s.m)) };
}

/** Oběhy z úseček pruhu, které míjejí střed `mid` úsečky `n` na její vzdálenější straně. */
function beside({ a, b, c, d, m }: Strip, n: number, mid: number): number {
  const limit = (at(c, n) + at(d, n)) / 2;
  let w = 0;
  for (let j = 0; j < a.length; j++) {
    const [p, q] = [a[j] as number, b[j] as number];
    if (p <= mid === q <= mid || j === n) continue;
    const from = c[j] as number;
    if (from + ((mid - p) / (q - p)) * ((d[j] as number) - from) > limit) w += m[j] as number;
  }
  return w;
}

const isSteep = (s: GridSeg) => Math.abs(s.by - s.ay) > Math.abs(s.bx - s.ax);

/** Počet oběhů těsně nad středem každé ploché úsečky, u strmých těsně vpravo (`steep`). */
function windings(segs: readonly GridSeg[], steep: boolean): Int32Array {
  const out = new Int32Array(segs.length);
  const near = stripes(extents(segs, steep ? 'y' : 'x'));
  near.lists.forEach((list, k) => {
    const own = list.map((i) => at(segs, i));
    const strip = stripOf(own, steep);
    own.forEach((s, n) => {
      const mid = (at(strip.a, n) + at(strip.b, n)) / 2;
      if (isSteep(s) === steep && near.of(mid) === k) out[at(list, n)] = beside(strip, n, mid);
    });
  });
  return out;
}

/** Hranice oblasti: úsečky s oblastí jen na jedné straně, otočené tak, že leží vlevo. */
function boundary(segs: readonly GridSeg[]): GridSeg[] {
  const [right, above] = [windings(segs, true), windings(segs, false)];
  return segs.flatMap((s, i) => {
    const steep = isSteep(s);
    const far = at(steep ? right : above, i);
    // Směr, při kterém leží strana `far` vpravo (strmá nahoru: vpravo; plochá doleva: nahoře = vpravo).
    const same = steep ? s.by > s.ay : s.bx < s.ax;
    const near = far + (same ? s.m : -s.m);
    if (far > 0 === near > 0) return [];
    const keep = near > 0 === same;
    return [keep ? { ...s, m: 1 } : { ax: s.bx, ay: s.by, bx: s.ax, by: s.ay, m: 1 }];
  });
}

/** Spojí úsečky do jednoduchých smyček; null = smyčka se nezavřela (zaokrouhlení). */
function chain(segs: readonly GridSeg[]): P[][] | null {
  const out = new Map<number, number[]>();
  for (const s of segs) {
    const k = keyOf(s.ax, s.ay);
    out.set(k, [...(out.get(k) ?? []), keyOf(s.bx, s.by)]);
  }
  const loops: P[][] = [];
  for (const start of out.keys())
    while (out.get(start)?.length) {
      const path = [start];
      const place = new Map([[start, 0]]);
      for (;;) {
        const to = out.get(path.at(-1) as number)?.pop();
        if (to === undefined) return null;
        const i = place.get(to);
        if (i === undefined) {
          place.set(to, path.length);
          path.push(to);
          continue;
        }
        // Bod se opakuje: odřízne se hotová smyčka, zbytek cesty pokračuje.
        const loop = path.splice(i + 1);
        for (const p of loop) place.delete(p);
        loops.push([to, ...loop].map(pointOf));
        if (i === 0) break;
      }
    }
  return loops;
}

/** Smyčky obrysu oblasti (obrys proti směru hodin, otvor po směru); null = nepodařilo se spojit. */
export const regionLoops = (segs: readonly GridSeg[]): P[][] | null => chain(boundary(arranged(segs)));
