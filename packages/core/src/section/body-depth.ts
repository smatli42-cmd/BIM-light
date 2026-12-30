// Hloubka tělesa po ploškách (chyba z praxe 2026-12-30): rovina střechy skloněná napříč pohledem je v průmětu jen pás
// a výška v něm hloubku neurčí. Začíná u řezu, ale za otvorem vikýře pokračuje o mnoho metrů dál – nejbližší bod
// celé roviny proto pro zakrývání nestačí. Hloubka v bodě výkresu = nejbližší z plošek těles na paprsku pohledu.
import type { Vec2 } from '../geometry/index.ts';

/** Bod plošky v průmětu: x = u, y = z, d = hloubka za rovinou úseku. */
export interface DepthPoint extends Vec2 {
  readonly d: number;
}

export interface BodyFace {
  readonly ring: readonly Vec2[];
  /** Nejbližší bod plošky. */
  readonly depth: number;
  /** Hloubka roviny plošky v bodě výkresu, nejvýš v rozsahu plošky. */
  readonly at: (p: Vec2) => number;
}

export interface BodyDepth {
  readonly faces: readonly BodyFace[];
  /** Hloubka nejbližší plošky v bodě (Infinity = těleso tu není). */
  readonly at: (p: Vec2) => number;
}

/** Tolerance (mm): bod na obrysu plošky do ní patří. */
const EDGE = 0.5;
/** Užší ploška (mm) je viděná z boku: v průmětu je čarou a nic nezakrývá. */
const THIN = 0.01;

/** Konvexní ploška z průmětu; null = viděná z boku. */
function faceOf(pts: readonly DepthPoint[]): (BodyFace & { has: (p: Vec2) => boolean }) | null {
  const [a] = pts;
  if (!a) return null;
  // Největší trojúhelník z prvního vrcholu dá rovinu plošky nejpřesněji.
  let best = { det: 0, b: a, c: a };
  let area = 0;
  for (let i = 1; i + 1 < pts.length; i++) {
    const [b, c] = [pts[i] as DepthPoint, pts[i + 1] as DepthPoint];
    const det = (b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y);
    area += det;
    if (Math.abs(det) > Math.abs(best.det)) best = { det, b, c };
  }
  const edges = pts.map((p, i) => {
    const q = pts[(i + 1) % pts.length] as DepthPoint;
    return { p, dx: q.x - p.x, dy: q.y - p.y, len: Math.hypot(q.x - p.x, q.y - p.y) };
  });
  if (!best.det || Math.abs(area) / Math.max(...edges.map((e) => e.len)) < THIN) return null;
  const { det, b, c } = best;
  const sign = Math.sign(area);
  const range = (v: readonly number[]) => [Math.min(...v), Math.max(...v)] as [number, number];
  const [near, far] = range(pts.map((p) => p.d));
  const [x0, x1] = range(pts.map((p) => p.x));
  const [y0, y1] = range(pts.map((p) => p.y));
  return {
    ring: pts.map(({ x, y }) => ({ x, y })),
    depth: near,
    at: (p) => {
      const v = ((p.x - a.x) * (c.y - a.y) - (c.x - a.x) * (p.y - a.y)) / det;
      const w = ((b.x - a.x) * (p.y - a.y) - (p.x - a.x) * (b.y - a.y)) / det;
      return Math.max(near, Math.min(far, a.d + v * (b.d - a.d) + w * (c.d - a.d)));
    },
    has: (p) =>
      p.x >= x0 - EDGE &&
      p.x <= x1 + EDGE &&
      p.y >= y0 - EDGE &&
      p.y <= y1 + EDGE &&
      edges.every((e) => sign * (e.dx * (p.y - e.p.y) - e.dy * (p.x - e.p.x)) >= -EDGE * e.len),
  };
}

/** Hloubka tělesa z průmětu jeho (konvexních) plošek. */
export function bodyDepth(polys: readonly (readonly DepthPoint[])[]): BodyDepth {
  const faces = polys.flatMap((p) => faceOf(p) ?? []);
  return {
    faces,
    at: (p) => faces.reduce((d, x) => (x.depth < d && x.has(p) ? Math.min(d, x.at(p)) : d), Infinity),
  };
}
