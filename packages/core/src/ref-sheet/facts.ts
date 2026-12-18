// Fakta oblasti listu (navrh-pdf-podklad 4.5, PM3 – pdf_facts): co se dá z kresby změřit, bez výkladu.
// parallels = dvojice rovnoběžných úseček blízko sebe (tloušťka desky, bok, lamela) seskupené podle
// vzdálenosti; rows = řada shodných obrysů ve stejné rozteči (lamely, dvířka). Rozměry ve skutečných mm podle
// měřítka oblasti (bez měřítka v mm papíru). Co je deska a co lamela, rozhoduje AI (Rozhodl Code 11).
import type { Vec2 } from '../geometry/vec.ts';
import { itemEdges } from './outline-edges.ts';
import type { RefOutline } from './outlines.ts';
import type { RefItem } from './types.ts';

/** Nejvýš tolik úseček oblasti se porovnává po dvojicích (víc = parallels vynechány). */
export const FACTS_MAX_LINES = 3000;
/** Rovnoběžky dál od sebe než tolik skutečných mm nejsou tloušťka. */
export const PARALLEL_MAX = 100;

const ANG_TOL = 0.5 * (Math.PI / 180);
const r1 = (x: number) => Math.round(x * 10) / 10;

export interface RefParallel {
  /** Vzdálenost rovnoběžek (skutečné mm, zaokrouhleno na 0,5). */
  readonly distance: number;
  readonly count: number;
  /** Souhrnná délka překrytí (skutečné mm). */
  readonly length: number;
}

interface Line {
  readonly a: Vec2;
  readonly d: Vec2;
  readonly len: number;
}

const lineOf = (a: Vec2, b: Vec2): Line | null => {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  return len > 1e-6 ? { a, d: { x: (b.x - a.x) / len, y: (b.y - a.y) / len }, len } : null;
};

/** Vzdálenost a délka překrytí dvou rovnoběžek; null = nejsou rovnoběžné nebo se nepřekrývají. */
function pairOf(p: Line, q: Line): { dist: number; overlap: number } | null {
  if (Math.abs(p.d.x * q.d.y - p.d.y * q.d.x) > Math.sin(ANG_TOL)) return null;
  const rx = q.a.x - p.a.x;
  const ry = q.a.y - p.a.y;
  const dist = Math.abs(rx * p.d.y - ry * p.d.x);
  const t0 = rx * p.d.x + ry * p.d.y;
  const t1 = t0 + q.len * (q.d.x * p.d.x + q.d.y * p.d.y);
  const overlap = Math.min(p.len, Math.max(t0, t1)) - Math.max(0, Math.min(t0, t1));
  return overlap > 1e-6 ? { dist, overlap } : null;
}

/** Nejbližší překrytá rovnoběžka úsečky i (dál než tol, blíž než PARALLEL_MAX skutečných mm). */
function nearest(lines: readonly Line[], i: number, scale: number, tol: number) {
  let best: { dist: number; overlap: number; j: number } | null = null;
  for (let j = 0; j < lines.length; j++) {
    const r = j === i ? null : pairOf(lines[i] as Line, lines[j] as Line);
    if (r && r.dist > tol && r.dist * scale <= PARALLEL_MAX && (!best || r.dist < best.dist))
      best = { ...r, j };
  }
  return best;
}

/** Rovnoběžky: ke každé úsečce nejbližší překrytá rovnoběžka; skupiny podle vzdálenosti, nejdelší první. */
export function findParallels(items: readonly RefItem[], scale: number, tol: number): RefParallel[] | null {
  const lines = items
    .flatMap(itemEdges)
    .filter((e) => e.k === 0)
    .map((e) => lineOf(e.a, e.b))
    .filter((l): l is Line => !!l);
  if (lines.length > FACTS_MAX_LINES) return null;
  const groups = new Map<number, { count: number; length: number }>();
  const seen = new Set<string>();
  for (let i = 0; i < lines.length; i++) {
    const b = nearest(lines, i, scale, tol);
    const pair = b && (b.j < i ? `${b.j},${i}` : `${i},${b.j}`);
    if (!b || !pair || seen.has(pair)) continue; // dvojice se počítá jednou
    seen.add(pair);
    const key = Math.round(b.dist * scale * 2) / 2;
    const g = groups.get(key) ?? { count: 0, length: 0 };
    groups.set(key, { count: g.count + 1, length: g.length + b.overlap * scale });
  }
  return [...groups]
    .map(([distance, g]) => ({ distance, count: g.count, length: r1(g.length) }))
    .sort((a, b) => b.length - a.length);
}

export interface RefRow {
  readonly count: number;
  /** Rozteč středů (skutečné mm); null = rozteč není stálá (pak pitches). */
  readonly pitch: number | null;
  readonly pitches?: readonly number[];
  readonly size: { readonly w: number; readonly h: number };
  readonly axis: 'x' | 'y';
  readonly ids: readonly number[];
}

const center = (o: RefOutline) => ({ x: (o.box.x0 + o.box.x1) / 2, y: (o.box.y0 + o.box.y1) / 2 });

/** Skupiny obrysů se stejným obalem (porovnání s prvním členem, ne zaokrouhlení – bez hrany buňky). */
function sameSize(outlines: readonly RefOutline[], tol: number): RefOutline[][] {
  const size = (o: RefOutline) => [o.box.x1 - o.box.x0, o.box.y1 - o.box.y0] as const;
  const groups: RefOutline[][] = [];
  for (const o of outlines) {
    const [w, h] = size(o);
    const g = groups.find((x) => {
      const [gw, gh] = size(x[0] as RefOutline);
      return Math.abs(gw - w) <= tol && Math.abs(gh - h) <= tol;
    });
    if (g) g.push(o);
    else groups.push([o]);
  }
  return groups;
}

/** Řady shodných obrysů (aspoň 3 stejného obalu a obsahu), seřazené podle počtu. */
export function findRows(outlines: readonly RefOutline[], scale: number, tol: number): RefRow[] {
  const rows: RefRow[] = [];
  for (const g of sameSize(outlines, 2 * tol)) {
    if (g.length < 3 || g.some((o) => Math.abs(o.area - (g[0] as RefOutline).area) > 0.02 * o.area)) continue;
    const cs = g.map(center);
    const spread = (k: 'x' | 'y') => Math.max(...cs.map((c) => c[k])) - Math.min(...cs.map((c) => c[k]));
    const axis = spread('x') >= spread('y') ? 'x' : 'y';
    const sorted = [...g].sort((a, b) => center(a)[axis] - center(b)[axis]);
    const steps = sorted
      .slice(1)
      .map((o, i) => (center(o)[axis] - center(sorted[i] as RefOutline)[axis]) * scale);
    const even = steps.every(
      (s) => Math.abs(s - (steps[0] as number)) <= Math.max(2 * tol * scale, 0.01 * s),
    );
    const avg = steps.reduce((s, x) => s + x, 0) / steps.length;
    const box = (sorted[0] as RefOutline).box;
    rows.push({
      count: g.length,
      pitch: even ? r1(avg) : null,
      ...(even ? {} : { pitches: [...new Set(steps.map(r1))] }),
      size: { w: r1((box.x1 - box.x0) * scale), h: r1((box.y1 - box.y0) * scale) },
      axis,
      ids: sorted.map((o) => o.id),
    });
  }
  return rows.sort((a, b) => b.count - a.count);
}
