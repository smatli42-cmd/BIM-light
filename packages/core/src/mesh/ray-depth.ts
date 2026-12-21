// Hloubka povrchu sítě v bodě výkresu (zakrývání v pohledu, navrh-3d-tvary 5.3): nejbližší trojúhelník, který
// paprsek pohledu protne za rovinou řezu. Trojúhelníky jsou v rovině kresby roztříděné do čtvercové sítě, takže
// dotaz projde jen pár z nich; třídí se až při prvním dotazu.
import type { Vec2 } from '../geometry/index.ts';
import { at, eachTriangle, type MeshView, type TriMesh } from './types.ts';

/** Hloubka nejbližšího povrchu v bodě výkresu; null = paprsek síť mine. */
export type RayDepth = (p: Vec2) => number | null;

/** Bod do této vzdálenosti (mm) od hrany trojúhelníku ho ještě zasáhne. */
const EDGE = 0.01;
/** Povrch v rovině řezu se počítá (mm). */
const NEAR = 0.01;

interface Tri {
  readonly a: Vec2;
  readonly b: Vec2;
  readonly c: Vec2;
  readonly da: number;
  readonly db: number;
  readonly dc: number;
  readonly area: number;
}

/** Hloubka trojúhelníku v bodě, nebo null mimo něj. */
function hit(t: Tri, p: Vec2): number | null {
  const edge = (u: Vec2, v: Vec2) => (v.x - u.x) * (p.y - u.y) - (v.y - u.y) * (p.x - u.x);
  const s = Math.sign(t.area);
  const [wa, wb, wc] = [edge(t.b, t.c) * s, edge(t.c, t.a) * s, edge(t.a, t.b) * s];
  const tol = (u: Vec2, v: Vec2) => -EDGE * (Math.abs(v.x - u.x) + Math.abs(v.y - u.y));
  if (wa < tol(t.b, t.c) || wb < tol(t.c, t.a) || wc < tol(t.a, t.b)) return null;
  const d = (wa * t.da + wb * t.db + wc * t.dc) / Math.abs(t.area);
  return Math.min(Math.max(d, Math.min(t.da, t.db, t.dc)), Math.max(t.da, t.db, t.dc));
}

function trianglesOf(m: TriMesh, view: MeshView): Tri[] {
  const flat = m.points.map(view.flat);
  const depth = m.points.map(view.depth);
  const out: Tri[] = [];
  eachTriangle(m, (i, j, k) => {
    const [a, b, c] = [at(flat, i), at(flat, j), at(flat, k)];
    const area = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    if (Math.abs(area) > 1e-6)
      out.push({ a, b, c, da: at(depth, i), db: at(depth, j), dc: at(depth, k), area });
  });
  return out;
}

function binned(tris: readonly Tri[]): (p: Vec2) => readonly Tri[] {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const t of tris)
    for (const q of [t.a, t.b, t.c]) {
      [x0, x1] = [Math.min(x0, q.x), Math.max(x1, q.x)];
      [y0, y1] = [Math.min(y0, q.y), Math.max(y1, q.y)];
    }
  const n = Math.max(1, Math.min(64, Math.ceil(Math.sqrt(tris.length) / 2)));
  const [sx, sy] = [n / (x1 - x0 || 1), n / (y1 - y0 || 1)];
  const cell = (v: number) => Math.max(0, Math.min(n - 1, Math.floor(v)));
  const bins = Array.from({ length: n * n }, (): Tri[] => []);
  for (const t of tris) {
    const [xs, ys] = [
      [t.a.x, t.b.x, t.c.x],
      [t.a.y, t.b.y, t.c.y],
    ];
    const [i0, i1] = [cell((Math.min(...xs) - EDGE - x0) * sx), cell((Math.max(...xs) + EDGE - x0) * sx)];
    const [j0, j1] = [cell((Math.min(...ys) - EDGE - y0) * sy), cell((Math.max(...ys) + EDGE - y0) * sy)];
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) at(bins, j * n + i).push(t);
  }
  return (p) =>
    p.x < x0 - EDGE || p.x > x1 + EDGE || p.y < y0 - EDGE || p.y > y1 + EDGE
      ? []
      : at(bins, cell((p.y - y0) * sy) * n + cell((p.x - x0) * sx));
}

/** Funkce hloubky sítě; `near` = rovina řezu (co je před ní, nezakrývá). */
export function rayDepth(m: TriMesh, view: MeshView, near = -Infinity): RayDepth {
  let find: ((p: Vec2) => readonly Tri[]) | null = null;
  return (p) => {
    find ??= binned(trianglesOf(m, view));
    let best: number | null = null;
    for (const t of find(p)) {
      const d = hit(t, p);
      if (d !== null && d >= near - NEAR && (best === null || d < best)) best = d;
    }
    return best;
  };
}

const AROUND = Array.from({ length: 8 }, (_, i) => [
  Math.cos((i * Math.PI) / 4),
  Math.sin((i * Math.PI) / 4),
]);

/** Hloubka i těsně vedle sítě (bod obrysu po zaokrouhlení): nejbližší zásah do 1 mm; jinak `fallback`. */
export function depthNear(ray: RayDepth, p: Vec2, fallback: number): number {
  const here = ray(p);
  if (here !== null) return here;
  for (const r of [0.1, 1]) {
    const ds = AROUND.flatMap(([x, y]) => ray({ x: p.x + (x ?? 0) * r, y: p.y + (y ?? 0) * r }) ?? []);
    if (ds.length) return Math.min(...ds);
  }
  return fallback;
}
