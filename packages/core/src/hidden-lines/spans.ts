// Úsečka proti trojúhelníkům: kde ji něco zakrývá a co je vidět těsně vedle ní. Počítá se přesně (ořez úsečky
// stranami trojúhelníku), ne po bodech – čára tak začíná a končí přesně na obrysu toho, co ji zakrývá.
import { alongCells, type Grid } from './grid.ts';
import type { Soup } from './soup.ts';

/** Úsečka v rovině kresby s hloubkou na koncích. */
export interface Seg {
  readonly ax: number;
  readonly ay: number;
  readonly ad: number;
  readonly bx: number;
  readonly by: number;
  readonly bd: number;
}

/** Úsek [od, do] podílu délky a nejbližší trojúhelník (−1 = nic). */
export interface Span {
  readonly from: number;
  readonly to: number;
  readonly tri: number;
}

export interface Field {
  readonly soup: Soup;
  readonly grid: Grid;
  /** O kolik (jednotky kresby) se trojúhelník při ořezu zvětší – sousední trojúhelníky na sebe naváží. */
  readonly grow: number;
  /** Tolerance hloubky v dané hloubce. */
  readonly slack: (d: number) => number;
  /** Přednost dřívějšího tělesa při stejné hloubce. */
  readonly tie: (body: number, d: number) => number;
}

/** Část úsečky uvnitř trojúhelníku → `hit`; false = mimo. */
const hit = [0, 0] as [number, number];
function inside(s: Soup, t: number, e: Seg, grow: number): boolean {
  const p = s.xy;
  const o = 6 * t;
  let [lo, hi] = [0, 1];
  for (let k = 0; k < 3; k++) {
    const [i, j] = [o + 2 * k, o + 2 * ((k + 1) % 3)];
    const [px, py] = [p[i] as number, p[i + 1] as number];
    const [dx, dy] = [(p[j] as number) - px, (p[j + 1] as number) - py];
    const l = Math.sqrt(dx * dx + dy * dy);
    const fa = dx * (e.ay - py) - dy * (e.ax - px) + grow * l;
    const fb = dx * (e.by - py) - dy * (e.bx - px) + grow * l;
    if (fa < 0 && fb < 0) return false;
    if (fa < 0) lo = Math.max(lo, fa / (fa - fb));
    else if (fb < 0) hi = Math.min(hi, fa / (fa - fb));
    if (lo >= hi) return false;
  }
  hit[0] = lo;
  hit[1] = hi;
  return true;
}

export const depthAt = (s: Soup, t: number, x: number, y: number): number =>
  (s.depth[3 * t] as number) + (s.depth[3 * t + 1] as number) * x + (s.depth[3 * t + 2] as number) * y;

/** Nepřesnost hloubky roviny viděné téměř hranou. */
export const steep = (s: Soup, t: number): number =>
  Math.abs(s.depth[3 * t + 1] as number) + Math.abs(s.depth[3 * t + 2] as number);

/** Zakryté úseky, sloučené a seřazené. */
export function hiddenSpans(f: Field, e: Seg): [number, number][] {
  const { soup: s, grid: g } = f;
  const stamp = ++g.stamp;
  const out: [number, number][] = [];
  const far = Math.max(e.ad, e.bd);
  alongCells(g, e.ax, e.ay, e.bx, e.by, (c) => {
    for (let k = g.start[c] as number; k < (g.start[c + 1] as number); k++) {
      const t = g.items[k] as number;
      if ((s.dmin[t] as number) > far) break;
      if (g.seen[t] === stamp) continue;
      g.seen[t] = stamp;
      if (!inside(s, t, e, f.grow)) continue;
      let [lo, hi] = hit;
      const eps = f.slack(far) + steep(s, t) * f.grow * 2;
      const at = (u: number) =>
        e.ad + (e.bd - e.ad) * u - depthAt(s, t, e.ax + (e.bx - e.ax) * u, e.ay + (e.by - e.ay) * u) - eps;
      const [ga, gb] = [at(lo), at(hi)];
      if (ga <= 0 && gb <= 0) continue;
      if (ga <= 0) lo += ((hi - lo) * ga) / (ga - gb);
      else if (gb <= 0) hi = lo + ((hi - lo) * ga) / (ga - gb);
      if (hi > lo) out.push([lo, hi]);
    }
  });
  return union(out, (2 * f.grow) / Math.max(1e-9, Math.hypot(e.bx - e.ax, e.by - e.ay)));
}

/** Sjednocení úseků; mezery do `gap` se zavřou. */
export function union(spans: [number, number][], gap: number): [number, number][] {
  spans.sort((a, b) => a[0] - b[0]);
  const out: [number, number][] = [];
  for (const [a, b] of spans) {
    const last = out[out.length - 1];
    if (last && a <= last[1] + gap) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
  }
  return out;
}

/** Doplněk úseků v [0, 1]. */
export function gaps(spans: readonly (readonly [number, number])[]): [number, number][] {
  const out: [number, number][] = [];
  let at = 0;
  for (const [a, b] of spans) {
    if (a > at) out.push([at, a]);
    at = Math.max(at, b);
  }
  if (at < 1) out.push([at, 1]);
  return out;
}

interface Piece {
  readonly tri: number;
  readonly lo: number;
  readonly hi: number;
  /** Hloubka (s předností tělesa) v podílech 0 a 1. */
  readonly d0: number;
  readonly d1: number;
}

/** Nejbližší povrch podél úsečky (dolní obálka hloubek). */
export function topSpans(f: Field, e: Seg): Span[] {
  const { soup: s, grid: g } = f;
  const stamp = ++g.stamp;
  const pieces: Piece[] = [];
  // Povrch přes celou úsečku: co je celé za ním, nemá smysl zkoušet.
  let wall = Infinity;
  alongCells(g, e.ax, e.ay, e.bx, e.by, (c) => {
    for (let k = g.start[c] as number; k < (g.start[c + 1] as number); k++) {
      const t = g.items[k] as number;
      if ((s.dmin[t] as number) > wall) break;
      if (g.seen[t] === stamp) continue;
      g.seen[t] = stamp;
      if (!inside(s, t, e, f.grow)) continue;
      const tie = f.tie(s.body[t] as number, e.ad);
      const [d0, d1] = [depthAt(s, t, e.ax, e.ay) + tie, depthAt(s, t, e.bx, e.by) + tie];
      pieces.push({ tri: t, lo: hit[0], hi: hit[1], d0, d1 });
      if (hit[0] <= 0 && hit[1] >= 1) wall = Math.min(wall, Math.max(d0, d1));
    }
  });
  return envelope(pieces);
}

const EPS = 1e-9;

function envelope(pieces: readonly Piece[]): Span[] {
  const marks = [...new Set([0, 1, ...pieces.flatMap((p) => [p.lo, p.hi])])].sort((a, b) => a - b);
  const out: Span[] = [];
  const add = (from: number, to: number, tri: number) => {
    const last = out[out.length - 1];
    if (last && last.tri === tri) out[out.length - 1] = { from: last.from, to, tri };
    else out.push({ from, to, tri });
  };
  const at = (p: Piece, u: number) => p.d0 + (p.d1 - p.d0) * u;
  const split = (live: readonly Piece[], a: number, b: number, left: number) => {
    const best = (u: number) => live.reduce((m, p) => (at(p, u) < at(m, u) ? p : m));
    const [p, q] = [best(a + (b - a) * 1e-3), best(b - (b - a) * 1e-3)];
    if (p === q || left === 0) return add(a, b, (left === 0 ? best((a + b) / 2) : p).tri);
    const slope = p.d1 - p.d0 - (q.d1 - q.d0);
    const u = Math.abs(slope) < 1e-300 ? (a + b) / 2 : (q.d0 - p.d0) / slope;
    if (!(u > a + EPS && u < b - EPS)) return add(a, b, p.tri);
    split(live, a, u, left - 1);
    split(live, u, b, left - 1);
  };
  for (let i = 0; i + 1 < marks.length; i++) {
    const [a, b] = [marks[i] as number, marks[i + 1] as number];
    if (b - a < EPS) continue;
    const mid = (a + b) / 2;
    const live = pieces.filter((p) => p.lo <= mid && p.hi >= mid);
    if (live.length) split(live, a, b, 4);
    else add(a, b, -1);
  }
  return out;
}
