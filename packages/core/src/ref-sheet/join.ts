// Spojení navazujících úseček a oblouků stejného vzhledu (navrh-pdf-podklad 4.3 krok 2). Spojuje se jen přes
// uzly, kde se potkají právě dva kusy – přes T-styk ani křížení ne, aby obrysy (PM3) zůstaly celé.
import type { Vec2 } from '../geometry/vec.ts';
import { PointGrid, UnionFind } from './grid.ts';

/** Kus k napojení: úsečka (bulge 0) nebo oblouk jako vyboulení (BulgePath). */
export interface JoinSeg {
  readonly a: Vec2;
  readonly b: Vec2;
  readonly bulge: number;
}

export interface Chain {
  readonly points: Vec2[];
  readonly bulges: number[];
  readonly closed: boolean;
}

const endOf = (s: JoinSeg, e: number): Vec2 => (e % 2 === 0 ? s.a : s.b);

/** Uzly koncových bodů v toleranci: konec e (2i = začátek kusu i, 2i+1 = konec) → seznam konců v uzlu. */
function nodes(segs: readonly JoinSeg[], tol: number) {
  const uf = new UnionFind(segs.length * 2);
  const grid = new PointGrid<number>(Math.max(tol * 2, 1e-3));
  for (let e = 0; e < segs.length * 2; e++) {
    const p = endOf(segs[e >> 1] as JoinSeg, e);
    for (const o of grid.near(p, tol)) uf.union(o, e);
    grid.add(p, e);
  }
  const at = new Map<number, number[]>();
  for (let e = 0; e < segs.length * 2; e++) {
    const n = uf.find(e);
    const list = at.get(n);
    if (list) list.push(e);
    else at.set(n, [e]);
  }
  return { node: (e: number) => uf.find(e), at };
}

/** Projde řetěz od konce e přes uzly stupně 2. */
function walk(segs: readonly JoinSeg[], start: number, seen: boolean[], g: ReturnType<typeof nodes>): Chain {
  const s0 = segs[start >> 1] as JoinSeg;
  const points: Vec2[] = [endOf(s0, start)];
  const bulges: number[] = [];
  let e = start;
  for (;;) {
    const i = e >> 1;
    const s = segs[i] as JoinSeg;
    seen[i] = true;
    const fwd = e % 2 === 0;
    points.push(fwd ? s.b : s.a);
    bulges.push(fwd ? s.bulge : -s.bulge);
    const out = e ^ 1;
    const here = g.at.get(g.node(out)) ?? [];
    if (here.length !== 2) return { points, bulges, closed: false };
    const next = here[0] === out ? (here[1] as number) : (here[0] as number);
    if (seen[next >> 1]) {
      const closed = next === start;
      if (closed) points.pop();
      return { points, bulges, closed };
    }
    e = next;
  }
}

/** Rozdělí kusy (jednoho vzhledu) na řetězy; uzavřené řetězy mají closed = true. */
export function chains(segs: readonly JoinSeg[], tol: number): Chain[] {
  const g = nodes(segs, tol);
  const seen = segs.map(() => false);
  const out: Chain[] = [];
  for (const list of g.at.values()) {
    if (list.length === 2) continue;
    for (const e of list) if (!seen[e >> 1]) out.push(walk(segs, e, seen, g));
  }
  for (let i = 0; i < segs.length; i++) if (!seen[i]) out.push(walk(segs, 2 * i, seen, g));
  return out;
}
