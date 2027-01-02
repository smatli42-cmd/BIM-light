// Hloubka tělesa po ploškách (chyba z praxe 2026-12-30): rovina střechy skloněná napříč pohledem je v průmětu jen pás
// a výška v něm hloubku neurčí. Začíná u řezu, ale za otvorem vikýře pokračuje o mnoho metrů dál – nejbližší bod
// celé roviny proto pro zakrývání nestačí. Hloubka v bodě výkresu = nejbližší z plošek těles na paprsku pohledu.
import { boxBins, type Box2 } from '../geometry/box-bins.ts';
import type { Vec2 } from '../geometry/index.ts';
import { countWork } from '../memo/work-counts.ts';
import { lastPoint } from './last-point.ts';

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
  /** Obrysy plošek, kterých se úsečka a–b může dotknout. */
  readonly ringsNear: (a: Vec2, b: Vec2) => (readonly Vec2[])[];
  /** Hloubka nejbližší plošky v bodě (Infinity = těleso tu není). */
  readonly at: (p: Vec2) => number;
}

/** Tolerance (mm): bod na obrysu plošky do ní patří. */
const EDGE = 0.5;
/** Užší ploška (mm) je viděná z boku: v průmětu je čarou a nic nezakrývá. */
const THIN = 0.01;

/** Ploška s obdélníkem zvětšeným o toleranci; `has` = leží bod v plošce? */
interface Face extends BodyFace {
  readonly box: Box2;
  readonly has: (p: Vec2) => boolean;
}

/** Konvexní ploška z průmětu; null = viděná z boku. */
function faceOf(pts: readonly DepthPoint[]): Face | null {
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
    const len = Math.hypot(q.x - p.x, q.y - p.y);
    return { x: p.x, y: p.y, dx: q.x - p.x, dy: q.y - p.y, len, least: -EDGE * len };
  });
  if (!best.det || Math.abs(area) / Math.max(...edges.map((e) => e.len)) < THIN) return null;
  const { det, b, c } = best;
  const sign = Math.sign(area);
  const range = (v: readonly number[]) => [Math.min(...v), Math.max(...v)] as [number, number];
  const [near, far] = range(pts.map((p) => p.d));
  const [x0, x1] = range(pts.map((p) => p.x));
  const [y0, y1] = range(pts.map((p) => p.y));
  const [left, right, low, high] = [x0 - EDGE, x1 + EDGE, y0 - EDGE, y1 + EDGE];
  return {
    ring: pts.map(({ x, y }) => ({ x, y })),
    depth: near,
    box: { min: { x: left, y: low }, max: { x: right, y: high } },
    at: (p) => {
      const v = ((p.x - a.x) * (c.y - a.y) - (c.x - a.x) * (p.y - a.y)) / det;
      const w = ((b.x - a.x) * (p.y - a.y) - (p.x - a.x) * (b.y - a.y)) / det;
      return Math.max(near, Math.min(far, a.d + v * (b.d - a.d) + w * (c.d - a.d)));
    },
    has: ({ x, y }) => {
      if (!(x >= left && x <= right && y >= low && y <= high)) return false;
      for (const e of edges) if (!(sign * (e.dx * (y - e.y) - e.dy * (x - e.x)) >= e.least)) return false;
      return true;
    },
  };
}

/** Hloubka tělesa z průmětu jeho (konvexních) plošek. */
export function bodyDepth(polys: readonly (readonly DepthPoint[])[]): BodyDepth {
  const faces = polys.flatMap((p) => faceOf(p) ?? []);
  // Skladba střechy má stovky plošek a řez se ptá statisíckrát: jen plošky z pole, ve kterém bod leží.
  let find: ((p: Vec2) => readonly Face[]) | null = null;
  return {
    faces,
    ringsNear: (a, b) => {
      const [x0, x1] = [Math.min(a.x, b.x), Math.max(a.x, b.x)];
      const [y0, y1] = [Math.min(a.y, b.y), Math.max(a.y, b.y)];
      const out: (readonly Vec2[])[] = [];
      for (const { box, ring } of faces)
        if (box.min.x <= x1 && box.max.x >= x0 && box.min.y <= y1 && box.max.y >= y0) out.push(ring);
      return out;
    },
    at: lastPoint((p) => {
      find ??= boxBins(
        [...faces].sort((x, y) => x.depth - y.depth),
        (x) => x.box,
      );
      const near = find(p);
      countWork('depthFace', near.length);
      let d = Infinity;
      for (const x of near) {
        // Seřazené od nejbližší: žádná další už blíž být nemůže.
        if (x.depth >= d) break;
        if (x.has(p)) d = Math.min(d, x.at(p));
      }
      return d;
    }),
  };
}
