// Rozdělení úseček v průsečících (navrh-3d-tvary 5.3): výsledné úsečky se potkávají jen v koncích. Počítá se
// v celočíselné mřížce, takže stejné body jsou opravdu stejné.
import { extents, neighbours, stripes, type GridSeg } from './segment-stripes.ts';
import { at } from './types.ts';

export type P = readonly [number, number];

/** Mřížka se vejde do 2²⁶ dílků na stranu – klíč bodu je celé číslo. */
const SPAN = 2 ** 26;
export const keyOf = (x: number, y: number) => x * SPAN + y;
export const pointOf = (k: number): P => [Math.floor(k / SPAN), k % SPAN];

interface Sum {
  readonly hi: number;
  readonly s: GridSeg;
  m: number;
}

/** Sečte úsečky se stejnými konci; opačné se ruší. Úsečka, která se s jinou nepotká, zůstane týmž objektem. */
function merged(segs: readonly GridSeg[]): GridSeg[] {
  const by = new Map<number, Sum[]>();
  for (const s of segs) {
    const [a, b] = [keyOf(s.ax, s.ay), keyOf(s.bx, s.by)];
    if (a === b) continue;
    const [lo, hi, m] = a < b ? [a, b, s.m] : [b, a, -s.m];
    const row = by.get(lo);
    const own = row?.find((r) => r.hi === hi);
    if (own) own.m += m;
    else if (row) row.push({ hi, s, m });
    else by.set(lo, [{ hi, s, m }]);
  }
  const out: GridSeg[] = [];
  for (const [lo, row] of by)
    for (const { hi, s, m } of row) {
      if (!m) continue;
      const [a, b] = m > 0 ? [lo, hi] : [hi, lo];
      if (s.m === Math.abs(m) && keyOf(s.ax, s.ay) === a) {
        out.push(s);
        continue;
      }
      const [[ax, ay], [bx, by2]] = [pointOf(a), pointOf(b)];
      out.push({ ax, ay, bx, by: by2, m: Math.abs(m) });
    }
  return out;
}

/** Bod p leží uvnitř úsečky s (do jednoho dílku mřížky)? Vrací parametr, jinak null. */
function onSegment(s: GridSeg, x: number, y: number): number | null {
  const [dx, dy] = [s.bx - s.ax, s.by - s.ay];
  const l2 = dx * dx + dy * dy;
  const t = ((x - s.ax) * dx + (y - s.ay) * dy) / l2;
  if (t <= 0 || t >= 1) return null;
  const off = Math.abs((x - s.ax) * dy - (y - s.ay) * dx) / Math.sqrt(l2);
  return off <= 0.75 ? t : null;
}

/** Body dělení úseček podle parametru; úsečka bez dělení tu není. */
type Cuts = Map<number, Map<number, P>>;

function cutAt(cuts: Cuts, i: number, t: number, p: P) {
  const own = cuts.get(i);
  if (own) own.set(t, p);
  else cuts.set(i, new Map([[t, p]]));
}

const isEnd = (g: GridSeg, x: number, y: number) => (x === g.ax && y === g.ay) || (x === g.bx && y === g.by);

/** Bod, který leží uvnitř úsečky `i`, ji rozdělí. */
function cutBy(segs: readonly GridSeg[], cuts: Cuts, i: number, x: number, y: number) {
  const seg = at(segs, i);
  if (isEnd(seg, x, y)) return;
  const t = onSegment(seg, x, y);
  if (t !== null) cutAt(cuts, i, t, [x, y]);
}

/** Zapíše body dělení dvojice úseček: průsečík a konce ležící na druhé úsečce. */
function splitPair(segs: readonly GridSeg[], cuts: Cuts, i: number, j: number) {
  const [s, o] = [at(segs, i), at(segs, j)];
  cutBy(segs, cuts, i, o.ax, o.ay);
  cutBy(segs, cuts, i, o.bx, o.by);
  cutBy(segs, cuts, j, s.ax, s.ay);
  cutBy(segs, cuts, j, s.bx, s.by);
  const [dx, dy, ex, ey] = [s.bx - s.ax, s.by - s.ay, o.bx - o.ax, o.by - o.ay];
  const den = dx * ey - dy * ex;
  if (!den) return;
  const t = ((o.ax - s.ax) * ey - (o.ay - s.ay) * ex) / den;
  const u = ((o.ax - s.ax) * dy - (o.ay - s.ay) * dx) / den;
  if (t <= 0 || t >= 1 || u <= 0 || u >= 1) return;
  const p: P = [Math.round(s.ax + dx * t), Math.round(s.ay + dy * t)];
  // Průsečík zaokrouhlený do konce úsečky ji nedělí (jinak by dělení nikdy neskončilo).
  if (!isEnd(s, ...p)) cutAt(cuts, i, t, p);
  if (!isEnd(o, ...p)) cutAt(cuts, j, u, p);
}

/** Úsečky seřazené podle levého kraje (stejné zůstanou v pořadí). */
function fromLeft(segs: readonly GridSeg[]): GridSeg[] {
  const { lo } = extents(segs, 'x');
  const order = Array.from(segs, (_, i) => i).sort((i, j) => at(lo, i) - at(lo, j));
  return order.map((i) => at(segs, i));
}

/** Úsečky po rozdělení v zapsaných bodech. */
function pieces(segs: readonly GridSeg[], cuts: Cuts): GridSeg[] {
  const out: GridSeg[] = [];
  segs.forEach((s, i) => {
    const own = cuts.get(i);
    if (!own) return void out.push(s);
    let [ax, ay] = [s.ax, s.ay];
    for (const [, [bx, by]] of [...own].sort((a, b) => a[0] - b[0])) {
      out.push({ ax, ay, bx, by, m: s.m });
      [ax, ay] = [bx, by];
    }
    out.push({ ax, ay, bx: s.bx, by: s.by, m: s.m });
  });
  return out;
}

/** Úsečky rozdělené v průsečících; null = nebylo co dělit. Dvojice z `known` se už porovnaly a nedělí se. */
function splitAll(segs: readonly GridSeg[], known: ReadonlySet<GridSeg>): GridSeg[] | null {
  const sorted = fromLeft(segs);
  const cuts: Cuts = new Map();
  const [x, y] = [extents(sorted, 'x'), extents(sorted, 'y')];
  const rows = stripes(y);
  const done = sorted.map((s) => known.has(s));
  // Úsečka z minulého kola se porovná jen s novými: po prvním kole jich zbývá pár.
  const fresh = known.size ? { ...rows, lists: rows.lists.map((l) => l.filter((i) => !done[i])) } : rows;
  for (let i = 0; i < sorted.length; i++)
    for (const j of neighbours(x, y, done[i] ? fresh : rows, i)) splitPair(sorted, cuts, i, j);
  return cuts.size ? pieces(sorted, cuts) : null;
}

/** Nejvýš kol dělení (obvykle stačí 2–3). */
const ROUNDS = 12;

/**
 * Úsečky, které se potkávají jen v koncích. Zaokrouhlení průsečíku na mřížku úsečku nepatrně pohne a ta může
 * zkřížit sousední – dělí se proto znovu, dokud je co dělit.
 */
export function arranged(segs: readonly GridSeg[]): GridSeg[] {
  let out = merged(segs);
  let known: ReadonlySet<GridSeg> = new Set();
  for (let i = 0; i < ROUNDS; i++) {
    const next = splitAll(out, known);
    if (!next) break;
    known = new Set(out);
    out = merged(next);
  }
  return out;
}
