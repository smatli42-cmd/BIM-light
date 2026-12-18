// Plochy z rozdělených hran (navrh-pdf-podklad 4.5, PM3): uzly v toleranci, bez visících konců, obíhání
// polohran (interiér vlevo). Plocha s kladným obsahem je omezená (obrys); záporná je vnější hranice souvislé
// skupiny čar (kandidát na otvor v ploše, která ji obklopuje). Vše v mm papíru.
import { segOf, segPoint } from '../geometry/bulge-path.ts';
import type { Vec2 } from '../geometry/vec.ts';
import { PointGrid, UnionFind } from './grid.ts';
import type { RefEdge } from './outline-edges.ts';

/** Uzavřený obrys: body a vyboulení úseků (úsek i vede z bodu i do i + 1, poslední do prvního). */
export interface RefRing {
  readonly points: readonly Vec2[];
  readonly bulges: readonly number[];
}

/** Cyklus grafu: obrys, obsah se znaménkem, souvislá skupina a zdrojové položky. */
export interface RefCycle {
  readonly ring: RefRing;
  readonly area: number;
  readonly group: number;
  readonly src: readonly number[];
}

interface GEdge {
  u: number;
  v: number;
  k: number;
  src: number;
}

/** Obsah obrysu se znaménkem (kladný proti směru hodin), oblouky jako kruhové úseče. */
export function ringArea(r: RefRing): number {
  const n = r.points.length;
  let s = 0;
  for (let i = 0; i < n; i++) {
    const a = r.points[i] as Vec2;
    const b = r.points[(i + 1) % n] as Vec2;
    s += (a.x * b.y - b.x * a.y) / 2;
    const arc = segOf(a, b, r.bulges[i] ?? 0).arc;
    if (arc) s += ((arc.radius * arc.radius) / 2) * (arc.sweep - Math.sin(arc.sweep));
  }
  return s;
}

/** Uzly (sloučené v toleranci) a hrany grafu bez duplicit a smyček. */
function graphOf(edges: readonly RefEdge[], tol: number) {
  const grid = new PointGrid<number>(tol);
  const nodes: Vec2[] = [];
  const node = (p: Vec2) => {
    const hit = grid.near(p, tol)[0];
    if (hit !== undefined) return hit;
    nodes.push(p);
    grid.add(p, nodes.length - 1);
    return nodes.length - 1;
  };
  const seen = new Set<string>();
  const out: GEdge[] = [];
  for (const e of edges) {
    let [u, v, k] = [node(e.a), node(e.b), e.k];
    if (u === v) continue;
    if (u > v) [u, v, k] = [v, u, -k];
    const key = `${u},${v},${Math.round(k * 1e3)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ u, v, k, src: e.src });
  }
  return { nodes, edges: dropDangles(out, nodes.length) };
}

/** Bez visících konců (uzel jen s jednou hranou) – kousky čar, které nic neuzavírají. */
function dropDangles(edges: GEdge[], n: number): GEdge[] {
  const deg = new Array<number>(n).fill(0);
  for (const e of edges) {
    deg[e.u] = (deg[e.u] ?? 0) + 1;
    deg[e.v] = (deg[e.v] ?? 0) + 1;
  }
  const alive = edges.map(() => true);
  let changed = true;
  while (changed) {
    changed = false;
    edges.forEach((e, i) => {
      if (alive[i] && ((deg[e.u] ?? 0) < 2 || (deg[e.v] ?? 0) < 2)) {
        alive[i] = false;
        deg[e.u] = (deg[e.u] ?? 0) - 1;
        deg[e.v] = (deg[e.v] ?? 0) - 1;
        changed = true;
      }
    });
  }
  return edges.filter((_, i) => alive[i]);
}

/** Odchozí polohrany uzlů seřazené proti směru hodin (úhel tečny, při shodě zakřivení). */
function fans(nodes: readonly Vec2[], edges: readonly GEdge[]) {
  const half = (h: number) => {
    const e = edges[h >> 1] as GEdge;
    return h & 1 ? { from: e.v, to: e.u, k: -e.k } : { from: e.u, to: e.v, k: e.k };
  };
  const out: number[][] = nodes.map(() => []);
  const key = new Map<number, [number, number]>();
  for (let h = 0; h < edges.length * 2; h++) {
    const x = half(h);
    const s = segOf(nodes[x.from] as Vec2, nodes[x.to] as Vec2, x.k);
    const t = segPoint(s, 0).t;
    key.set(h, [Math.atan2(t.y, t.x), s.arc ? Math.sign(x.k) / s.arc.radius : 0]);
    out[x.from]?.push(h);
  }
  const cmp = (a: number, b: number) => {
    const [ka, kb] = [key.get(a) as [number, number], key.get(b) as [number, number]];
    return ka[0] - kb[0] || ka[1] - kb[1];
  };
  for (const f of out) f.sort(cmp);
  return { out, half };
}

/** Všechny cykly grafu z hran (tol = mm papíru pro sloučení uzlů). */
export function findCycles(edges: readonly RefEdge[], tol: number): RefCycle[] {
  const g = graphOf(edges, tol);
  const { out, half } = fans(g.nodes, g.edges);
  const uf = new UnionFind(g.nodes.length);
  for (const e of g.edges) uf.union(e.u, e.v);
  const pos = new Map<number, number>();
  out.forEach((f) => f.forEach((h, i) => pos.set(h, i)));
  const used = new Set<number>();
  const cycles: RefCycle[] = [];
  for (let h0 = 0; h0 < g.edges.length * 2; h0++) {
    if (used.has(h0)) continue;
    const points: Vec2[] = [];
    const bulges: number[] = [];
    const src = new Set<number>();
    let h = h0;
    while (!used.has(h)) {
      used.add(h);
      const x = half(h);
      points.push(g.nodes[x.from] as Vec2);
      bulges.push(x.k);
      src.add((g.edges[h >> 1] as GEdge).src);
      const fan = out[x.to] as number[];
      const i = pos.get(h ^ 1) as number;
      h = fan[(i - 1 + fan.length) % fan.length] as number;
    }
    if (h !== h0) continue;
    const ring = { points, bulges };
    cycles.push({ ring, area: ringArea(ring), group: uf.find(g.edges[h0 >> 1]?.u ?? 0), src: [...src] });
  }
  return cycles;
}
