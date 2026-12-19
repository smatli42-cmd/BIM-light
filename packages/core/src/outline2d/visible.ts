// Viditelná část dílu v pohledu (fronta-nalezu-2 PM5-7): obrys dílu minus obrysy bližších dílů (s jejich
// otvory – otvorem je díl vidět). Výkres kreslí jen viditelnou část (deska stolu pod horní deskou pultu = L),
// proto ji pdf_compare porovnává místo celého dílu. Celý viditelný díl i celý zakrytý = null.
import {
  difference,
  intersectPolys,
  polygonsArea,
  unionAll,
  type PlanePolygon,
} from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/vec.ts';

interface Shape {
  readonly points: readonly Vec2[];
  readonly holes: readonly (readonly Vec2[])[];
  readonly near: number;
}

export interface VisiblePart {
  readonly points: readonly Vec2[];
  readonly holes: readonly (readonly Vec2[])[];
  readonly area: number;
}

const TOL = 0.05;
const r1 = (v: number) => Math.round(v * 10) / 10 + 0;
const xs = (s: Shape) => s.points.map((p) => p.x);
const ys = (s: Shape) => s.points.map((p) => p.y);
const overlaps = (a: Shape, b: Shape) =>
  Math.min(...xs(a)) < Math.max(...xs(b)) &&
  Math.min(...xs(b)) < Math.max(...xs(a)) &&
  Math.min(...ys(a)) < Math.max(...ys(b)) &&
  Math.min(...ys(b)) < Math.max(...ys(a));

/** a minus díl q (bez jeho otvorů: co je v otvoru, zůstane vidět). */
function minus(a: PlanePolygon[], q: Shape): PlanePolygon[] {
  const cut = difference(a, [q.points]);
  const seen = q.holes.length
    ? intersectPolys(
        a,
        q.holes.map((h) => ({ outer: [...h].reverse(), holes: [] })),
      )
    : [];
  return seen.length ? unionAll(cut, seen) : cut;
}

/** Viditelná část dílu p mezi díly all (největší kus), nebo null. */
export function visiblePart<T extends Shape>(p: T, all: readonly T[]): VisiblePart | null {
  const nearer = all.filter((q) => q !== p && q.near < p.near - TOL && overlaps(p, q));
  if (!nearer.length) return null;
  const whole: PlanePolygon[] = [{ outer: p.points, holes: p.holes }];
  const full = polygonsArea(whole);
  const left = nearer.reduce(minus, whole);
  const area = polygonsArea(left);
  if (area < 1 || area > full - 1) return null;
  const big = [...left].sort((a, b) => polygonsArea([b]) - polygonsArea([a]))[0] as PlanePolygon;
  const pt = (q: Vec2) => ({ x: r1(q.x), y: r1(q.y) });
  return { points: big.outer.map(pt), holes: big.holes.map((h) => h.map(pt)), area: Math.round(area) };
}
