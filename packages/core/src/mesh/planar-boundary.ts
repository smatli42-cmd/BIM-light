// Obrys oblasti pokryté orientovanými úsečkami (navrh-3d-tvary 5.3): úsečky tvoří uzavřené smyčky, které se smí
// křížit a překrývat (obrys přivrácených ploch sítě). Oblast = místa s kladným počtem oběhů. Úsečky se rozdělí
// v průsečících, zůstanou ty, které mají oblast jen na jedné straně, a spojí se do jednoduchých smyček.
// Počítá se v celočíselné mřížce, takže stejné body jsou opravdu stejné.
import { at } from './types.ts';

/** Úsečka v mřížce: a → b, `m` = kolikrát (oblast leží vlevo). */
export interface GridSeg {
  readonly ax: number;
  readonly ay: number;
  readonly bx: number;
  readonly by: number;
  readonly m: number;
}
type P = readonly [number, number];

/** Mřížka se vejde do 2²⁶ dílků na stranu – klíč bodu je celé číslo. */
const SPAN = 2 ** 26;
const keyOf = (x: number, y: number) => x * SPAN + y;
const pointOf = (k: number): P => [Math.floor(k / SPAN), k % SPAN];

/** Sečte úsečky se stejnými konci; opačné se ruší. */
function merged(segs: readonly GridSeg[]): GridSeg[] {
  const by = new Map<number, Map<number, number>>();
  for (const s of segs) {
    const [a, b] = [keyOf(s.ax, s.ay), keyOf(s.bx, s.by)];
    if (a === b) continue;
    const [lo, hi, m] = a < b ? [a, b, s.m] : [b, a, -s.m];
    const row = by.get(lo) ?? new Map<number, number>();
    by.set(lo, row);
    row.set(hi, (row.get(hi) ?? 0) + m);
  }
  const out: GridSeg[] = [];
  for (const [lo, row] of by)
    for (const [hi, m] of row) {
      if (!m) continue;
      const [[ax, ay], [bx, by2]] = m > 0 ? [pointOf(lo), pointOf(hi)] : [pointOf(hi), pointOf(lo)];
      out.push({ ax, ay, bx, by: by2, m: Math.abs(m) });
    }
  return out;
}

const minX = (s: GridSeg) => Math.min(s.ax, s.bx);
const maxX = (s: GridSeg) => Math.max(s.ax, s.bx);

/** Bod p leží uvnitř úsečky s (do jednoho dílku mřížky)? Vrací parametr, jinak null. */
function onSegment(s: GridSeg, x: number, y: number): number | null {
  const [dx, dy] = [s.bx - s.ax, s.by - s.ay];
  const l2 = dx * dx + dy * dy;
  const t = ((x - s.ax) * dx + (y - s.ay) * dy) / l2;
  if (t <= 0 || t >= 1) return null;
  const off = Math.abs((x - s.ax) * dy - (y - s.ay) * dx) / Math.sqrt(l2);
  return off <= 0.75 ? t : null;
}

/** Zapíše body dělení dvojice úseček: průsečík a konce ležící na druhé úsečce. */
function splitPair(s: GridSeg, o: GridSeg, cs: Map<number, P>, co: Map<number, P>) {
  const isEnd = (g: GridSeg, x: number, y: number) =>
    (x === g.ax && y === g.ay) || (x === g.bx && y === g.by);
  const add = (seg: GridSeg, to: Map<number, P>, x: number, y: number) => {
    if (isEnd(seg, x, y)) return;
    const t = onSegment(seg, x, y);
    if (t !== null) to.set(t, [x, y]);
  };
  add(s, cs, o.ax, o.ay);
  add(s, cs, o.bx, o.by);
  add(o, co, s.ax, s.ay);
  add(o, co, s.bx, s.by);
  const [dx, dy, ex, ey] = [s.bx - s.ax, s.by - s.ay, o.bx - o.ax, o.by - o.ay];
  const den = dx * ey - dy * ex;
  if (!den) return;
  const t = ((o.ax - s.ax) * ey - (o.ay - s.ay) * ex) / den;
  const u = ((o.ax - s.ax) * dy - (o.ay - s.ay) * dx) / den;
  if (t <= 0 || t >= 1 || u <= 0 || u >= 1) return;
  const p: P = [Math.round(s.ax + dx * t), Math.round(s.ay + dy * t)];
  // Průsečík zaokrouhlený do konce úsečky ji nedělí (jinak by dělení nikdy neskončilo).
  if (!isEnd(s, ...p)) cs.set(t, p);
  if (!isEnd(o, ...p)) co.set(u, p);
}

/** Úsečky rozdělené v průsečících; null = nebylo co dělit. */
function splitAll(segs: readonly GridSeg[]): GridSeg[] | null {
  const sorted = [...segs].sort((p, q) => minX(p) - minX(q));
  const cuts = sorted.map(() => new Map<number, P>());
  sorted.forEach((s, i) => {
    const [y0, y1] = [Math.min(s.ay, s.by), Math.max(s.ay, s.by)];
    for (let j = i + 1; j < sorted.length; j++) {
      const o = at(sorted, j);
      if (minX(o) > maxX(s) + 1) break;
      if (Math.min(o.ay, o.by) > y1 + 1 || Math.max(o.ay, o.by) < y0 - 1) continue;
      splitPair(s, o, at(cuts, i), at(cuts, j));
    }
  });
  if (cuts.every((c) => !c.size)) return null;
  return sorted.flatMap((s, i) => {
    const mid = [...at(cuts, i)].sort((a, b) => a[0] - b[0]).map((x) => x[1]);
    const pts: P[] = [[s.ax, s.ay], ...mid, [s.bx, s.by]];
    return pts.slice(1).map((q, k) => {
      const p = at(pts, k);
      return { ax: p[0], ay: p[1], bx: q[0], by: q[1], m: s.m };
    });
  });
}

/** Počet oběhů těsně nad úsečkou (u strmé těsně vpravo) z ostatních úseček. */
function windingBeside(s: GridSeg, all: readonly GridSeg[], steep: boolean): number {
  const [mx, my] = [(s.ax + s.bx) / 2, (s.ay + s.by) / 2];
  let w = 0;
  for (const o of all) {
    if (o === s) continue;
    if (steep) {
      if (o.ay <= my === o.by <= my) continue;
      const x = o.ax + ((my - o.ay) / (o.by - o.ay)) * (o.bx - o.ax);
      if (x > mx) w += o.by > o.ay ? o.m : -o.m;
    } else {
      if (o.ax <= mx === o.bx <= mx) continue;
      const y = o.ay + ((mx - o.ax) / (o.bx - o.ax)) * (o.by - o.ay);
      if (y > my) w += o.bx < o.ax ? o.m : -o.m;
    }
  }
  return w;
}

/** Hranice oblasti: úsečky s oblastí jen na jedné straně, otočené tak, že leží vlevo. */
function boundary(segs: readonly GridSeg[]): GridSeg[] {
  return segs.flatMap((s) => {
    const [dx, dy] = [s.bx - s.ax, s.by - s.ay];
    const steep = Math.abs(dy) > Math.abs(dx);
    const far = windingBeside(s, segs, steep);
    // Směr, při kterém leží strana `far` vpravo (strmá nahoru: vpravo; plochá doleva: nahoře = vpravo).
    const same = steep ? dy > 0 : dx < 0;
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

/** Nejvýš kol dělení (obvykle stačí 2–3). */
const ROUNDS = 12;

/**
 * Úsečky, které se potkávají jen v koncích. Zaokrouhlení průsečíku na mřížku úsečku nepatrně pohne a ta může
 * zkřížit sousední – dělí se proto znovu, dokud je co dělit.
 */
function arranged(segs: readonly GridSeg[]): GridSeg[] {
  let out = merged(segs);
  for (let i = 0; i < ROUNDS; i++) {
    const next = splitAll(out);
    if (!next) break;
    out = merged(next);
  }
  return out;
}

/** Smyčky obrysu oblasti (obrys proti směru hodin, otvor po směru); null = nepodařilo se spojit. */
export const regionLoops = (segs: readonly GridSeg[]): P[][] | null => chain(boundary(arranged(segs)));
