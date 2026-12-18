// Rozsekané přerušované oblouky → jeden čárkovaný (navrh-pdf-podklad 4.3 krok 4, PM2). Jako u přímé
// čárkované čáry (dashes.ts): kousky stejného vzhledu na jedné kružnici (střed a poloměr do tolerance),
// pravidelné čárky a mezery po obvodu a volné vnitřní konce. Kousky, které se dotýkají jiných čar, zůstanou.
import { dist, type Vec2 } from '../geometry/vec.ts';
import { median, runEnd } from './dashes.ts';
import type { PointGrid } from './grid.ts';
import type { Prim } from './prims.ts';

export type ArcPrim = Extract<Prim, { kind: 'arc' }>;

/** Kousek oblouku po obvodu: t v mm od úhlu 0, vždy proti směru hodin. */
interface Piece {
  readonly t0: number;
  readonly t1: number;
  readonly p: ArcPrim;
}

const TAU = 2 * Math.PI;
const angleOf = (c: Vec2, p: Vec2) => (Math.atan2(p.y - c.y, p.x - c.x) + TAU) % TAU;
const at = (c: Vec2, r: number, t: number): Vec2 => ({
  x: c.x + r * Math.cos(t / r),
  y: c.y + r * Math.sin(t / r),
});

/** Kousky jedné kružnice seřazené po obvodu; řada začíná za největší mezerou (přes úhel 0). */
function pieces(group: readonly ArcPrim[], r: number): Piece[] {
  const ps = group
    .map((p) => {
      const start = angleOf(p.c, p.sweep >= 0 ? p.a : p.b);
      return { t0: start * r, t1: (start + Math.abs(p.sweep)) * r, p };
    })
    .sort((a, b) => a.t0 - b.t0);
  let cut = 0;
  let best = -Infinity;
  ps.forEach((q, i) => {
    const prev = ps[(i + ps.length - 1) % ps.length] as Piece;
    const gap = (q.t0 - prev.t1 + TAU * r) % (TAU * r);
    if (gap > best) [best, cut] = [gap, i];
  });
  const shift = (ps[cut] as Piece).t0;
  return ps
    .map((q) => {
      const d = (q.t0 - shift + TAU * r) % (TAU * r);
      return { ...q, t0: d + shift, t1: d + shift + (q.t1 - q.t0) };
    })
    .sort((a, b) => a.t0 - b.t0);
}

/** Skupiny oblouků stejného vzhledu se stejným středem a poloměrem. */
function circles(arcs: readonly ArcPrim[], tol: number): ArcPrim[][] {
  const groups: ArcPrim[][] = [];
  for (const a of arcs) {
    const key = JSON.stringify(a.s);
    const g = groups.find((x) => {
      const f = x[0] as ArcPrim;
      return JSON.stringify(f.s) === key && dist(f.c, a.c) <= tol * 2 && Math.abs(f.r - a.r) <= tol * 2;
    });
    if (g) g.push(a);
    else groups.push([a]);
  }
  return groups;
}

/** Najde rozsekané čárkované oblouky; vrací je jako jeden oblouk s čárkováním a zbylé oblouky v pořadí. */
export function findDashedArcs(
  arcs: readonly ArcPrim[],
  ends: PointGrid<number>,
  tol: number,
): { dashed: ArcPrim[]; rest: ArcPrim[]; pieces: number } {
  const dashed: ArcPrim[] = [];
  const taken = new Set<ArcPrim>();
  const isFree = (p: Vec2) => ends.near(p, tol).length <= 1;
  for (const g of circles(arcs, tol)) {
    const f = g[0] as ArcPrim;
    if (f.s.dash || g.length < 3) continue;
    const c = f.c;
    const r = median(g.map((x) => x.r));
    const p = pieces(g, r);
    const innerFree = (i: number, j: number) =>
      p
        .slice(i, j + 1)
        .every((q, k) => (k === 0 || isFree(at(c, r, q.t0))) && (k === j - i || isFree(at(c, r, q.t1))));
    let i = 0;
    while (i < p.length) {
      const j = runEnd(p, i, tol);
      if (j < 0 || !innerFree(i, j)) {
        i++;
        continue;
      }
      const run = p.slice(i, j + 1);
      const t0 = (run[0] as Piece).t0;
      const t1 = (run[run.length - 1] as Piece).t1;
      const gaps = run.slice(1).map((q, k) => q.t0 - (run[k] as Piece).t1);
      const lens = run.slice(1, -1).map((q) => q.t1 - q.t0);
      const s = { ...f.s, dash: [median(lens), median(gaps)] };
      dashed.push({ kind: 'arc', s, c, r, a: at(c, r, t0), b: at(c, r, t1), sweep: (t1 - t0) / r });
      for (const q of run) taken.add(q.p);
      i = j + 1;
    }
  }
  return { dashed, rest: arcs.filter((a) => !taken.has(a)), pieces: taken.size };
}
