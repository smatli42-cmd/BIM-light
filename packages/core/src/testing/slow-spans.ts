// Původní pomalý výpočet zakrytých úseků a nejbližších ploch (do RD-43): každá čára se porovná se vším pod sebou a teprve
// pak se výsledek sloučí. Slouží jen testu, který s ním porovnává rychlý výpočet v hidden-lines/spans.ts.
import type { Span } from '../hidden-lines/envelope.ts';
import type { Grid } from '../hidden-lines/grid.ts';
import { depthAt, steep, type Field, type Seg } from '../hidden-lines/spans.ts';

/** Podíly délky uvnitř trojúhelníku; null = mimo. */
function inside(f: Field, t: number, e: Seg): [number, number] | null {
  const v = (k: number) => f.soup.xy[6 * t + (k % 6)] as number;
  let [lo, hi] = [0, 1];
  for (let k = 0; k < 6; k += 2) {
    const [px, py] = [v(k), v(k + 1)];
    const [dx, dy] = [v(k + 2) - px, v(k + 3) - py];
    const l = Math.sqrt(dx * dx + dy * dy);
    const fa = dx * (e.ay - py) - dy * (e.ax - px) + f.grow * l;
    const fb = dx * (e.by - py) - dy * (e.bx - px) + f.grow * l;
    if (fa < 0 && fb < 0) return null;
    if (fa < 0) lo = Math.max(lo, fa / (fa - fb));
    else if (fb < 0) hi = Math.min(hi, fa / (fa - fb));
    if (lo >= hi) return null;
  }
  return [lo, hi];
}

/** Políčka pod úsečkou. */
function cells(g: Grid, e: Seg): number[] {
  const { box, size, nx, ny } = g;
  const [ax, ay, bx, by] = e.ay > e.by ? [e.bx, e.by, e.ax, e.ay] : [e.ax, e.ay, e.bx, e.by];
  const pad = 1e-3 * size;
  const out: number[] = [];
  const y1 = Math.min(ny - 1, Math.floor((by + pad - box.y0) / size));
  const dy = by - ay;
  for (let y = Math.max(0, Math.floor((ay - pad - box.y0) / size)); y <= y1; y++) {
    const lo = box.y0 + y * size - pad;
    const t0 = dy > 1e-12 ? Math.max(0, (lo - ay) / dy) : 0;
    const t1 = dy > 1e-12 ? Math.min(1, (lo + size + 2 * pad - ay) / dy) : 1;
    if (t0 > t1) continue;
    const [p, q] = [ax + (bx - ax) * t0, ax + (bx - ax) * t1];
    const x0 = Math.max(0, Math.floor((Math.min(p, q) - pad - box.x0) / size));
    const x1 = Math.min(nx - 1, Math.floor((Math.max(p, q) + pad - box.x0) / size));
    for (let x = x0; x <= x1; x++) out.push(y * nx + x);
  }
  return out;
}

/** Trojúhelníky pod úsečkou, každý jednou; za hloubkou `limit()` hledání v políčku končí. */
function under(f: Field, e: Seg, limit: () => number, fn: (t: number) => void): number {
  const g = f.grid;
  const seen = new Set<number>();
  for (const c of cells(g, e))
    for (let k = g.start[c] as number; k < (g.start[c + 1] as number); k++) {
      const t = g.items[k] as number;
      if ((f.soup.dmin[t] as number) > limit()) break;
      if (seen.has(t)) continue;
      seen.add(t);
      fn(t);
    }
  return seen.size;
}

function union(spans: [number, number][], gap: number): [number, number][] {
  spans.sort((a, b) => a[0] - b[0]);
  const out: [number, number][] = [];
  for (const [a, b] of spans) {
    const last = out[out.length - 1];
    if (last && a <= last[1] + gap) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
  }
  return out;
}

/** Zakryté úseky a počet porovnání s trojúhelníky. */
export function slowHidden(f: Field, e: Seg): { spans: [number, number][]; tests: number } {
  const out: [number, number][] = [];
  const far = Math.max(e.ad, e.bd);
  const tests = under(
    f,
    e,
    () => far,
    (t) => {
      const hit = inside(f, t, e);
      if (!hit) return;
      let [lo, hi] = hit;
      const eps = f.slack(far) + steep(f.soup, t) * f.grow * 2;
      const at = (u: number) =>
        e.ad +
        (e.bd - e.ad) * u -
        depthAt(f.soup, t, e.ax + (e.bx - e.ax) * u, e.ay + (e.by - e.ay) * u) -
        eps;
      const [ga, gb] = [at(lo), at(hi)];
      if (ga <= 0 && gb <= 0) return;
      if (ga <= 0) lo += ((hi - lo) * ga) / (ga - gb);
      else if (gb <= 0) hi = lo + ((hi - lo) * ga) / (ga - gb);
      if (hi > lo) out.push([lo, hi]);
    },
  );
  return { spans: union(out, (2 * f.grow) / Math.max(1e-9, Math.hypot(e.bx - e.ax, e.by - e.ay))), tests };
}

interface Piece {
  readonly tri: number;
  readonly lo: number;
  readonly hi: number;
  readonly d0: number;
  readonly d1: number;
}

/** Nejbližší povrch podél úsečky. */
export function slowTop(f: Field, e: Seg): Span[] {
  const pieces: Piece[] = [];
  let wall = Infinity;
  under(
    f,
    e,
    () => wall,
    (t) => {
      const hit = inside(f, t, e);
      if (!hit) return;
      const tie = f.tie(f.soup.body[t] as number, e.ad);
      const [d0, d1] = [depthAt(f.soup, t, e.ax, e.ay) + tie, depthAt(f.soup, t, e.bx, e.by) + tie];
      pieces.push({ tri: t, lo: hit[0], hi: hit[1], d0, d1 });
      if (hit[0] <= 0 && hit[1] >= 1) wall = Math.min(wall, Math.max(d0, d1));
    },
  );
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
