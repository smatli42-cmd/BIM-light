// Řetěz kusů → položka listu (navrh-pdf-podklad 4.3 krok 3): navazující oblouky se stejným středem se sloučí,
// řady krátkých úseček na kružnici se nahradí obloukem, uzavřený řetěz na jedné kružnici je kružnice.
import { segOf } from '../geometry/bulge-path.ts';
import { dist, type Vec2 } from '../geometry/vec.ts';
import { arcsFromRuns, bulgeOf, circleThrough } from './arcs.ts';
import type { Chain } from './join.ts';

export type Shape =
  | { readonly kind: 'line'; readonly a: Vec2; readonly b: Vec2 }
  | {
      readonly kind: 'arc';
      readonly c: Vec2;
      readonly r: number;
      readonly a: Vec2;
      readonly b: Vec2;
      readonly sweep: number;
    }
  | { readonly kind: 'circle'; readonly c: Vec2; readonly r: number }
  | {
      readonly kind: 'polyline';
      readonly points: Vec2[];
      readonly bulges: number[];
      readonly closed: boolean;
    };

const deg = (rad: number) => (rad * 180) / Math.PI;
const sameCircle = (c1: Vec2, r1: number, c2: Vec2, r2: number, tol: number) => {
  const t = Math.max(tol * 2, Math.max(r1, r2) * 0.002);
  return dist(c1, c2) <= t && Math.abs(r1 - r2) <= t;
};

/** Sloučí sousední oblouky se stejnou kružnicí (otevřená řada bodů). */
function mergeArcs(points: Vec2[], bulges: number[], tol: number) {
  const pts: Vec2[] = [points[0] as Vec2];
  const bs: number[] = [];
  for (let i = 0; i < bulges.length; i++) {
    const s = segOf(points[i] as Vec2, points[i + 1] as Vec2, bulges[i] as number);
    const prev = bs.length
      ? segOf(pts[pts.length - 2] as Vec2, pts[pts.length - 1] as Vec2, bs[bs.length - 1] as number)
      : null;
    const total = prev?.arc && s.arc ? prev.arc.sweep + s.arc.sweep : 0;
    if (
      prev?.arc &&
      s.arc &&
      sameCircle(prev.arc.center, prev.arc.radius, s.arc.center, s.arc.radius, tol) &&
      Math.sign(prev.arc.sweep) === Math.sign(s.arc.sweep) &&
      Math.abs(total) < 2 * Math.PI - 1e-3
    ) {
      pts[pts.length - 1] = points[i + 1] as Vec2;
      bs[bs.length - 1] = bulgeOf(total);
    } else {
      pts.push(points[i + 1] as Vec2);
      bs.push(bulges[i] as number);
    }
  }
  return { points: pts, bulges: bs };
}

/** Uzavřený řetěz na jedné kružnici (oblouky se společným středem nebo hustý mnohoúhelník) → kružnice. */
function asCircle(ch: Chain, tol: number): { c: Vec2; r: number; fromLines: boolean } | null {
  const n = ch.points.length;
  if (!ch.closed || n < 2) return null;
  const segs = ch.bulges.map((k, i) => segOf(ch.points[i] as Vec2, ch.points[(i + 1) % n] as Vec2, k));
  const first = segs[0]?.arc;
  if (
    first &&
    segs.every((s) => s.arc && sameCircle(s.arc.center, s.arc.radius, first.center, first.radius, tol))
  )
    return { c: first.center, r: first.radius, fromLines: false };
  if (n < 8 || segs.some((s) => s.arc)) return null;
  const fit = circleThrough(
    ch.points[0] as Vec2,
    ch.points[Math.floor(n / 3)] as Vec2,
    ch.points[Math.floor((2 * n) / 3)] as Vec2,
  );
  if (!fit || ch.points.some((p) => Math.abs(dist(p, fit.c) - fit.r) > tol)) return null;
  return segs.every((s) => s.length <= fit.r * 0.8) ? { ...fit, fromLines: true } : null;
}

/** Jeden úsek → úsečka nebo oblouk. */
function single(a: Vec2, b: Vec2, k: number): Shape {
  const s = segOf(a, b, k);
  if (!s.arc) return { kind: 'line', a, b };
  return { kind: 'arc', c: s.arc.center, r: s.arc.radius, a, b, sweep: deg(s.arc.sweep) };
}

/** Převede řetěz na tvar; vrací i počet oblouků z úseček a zda vznikla kružnice. */
export function shapeOfChain(
  ch: Chain,
  tol: number,
  arcs = true,
): { shape: Shape; arcsFromLines: number; circle: boolean } {
  if (!arcs) {
    const p = ch.points;
    const shape: Shape =
      !ch.closed && ch.bulges.length === 1
        ? single(p[0] as Vec2, p[1] as Vec2, ch.bulges[0] as number)
        : { kind: 'polyline', points: [...p], bulges: [...ch.bulges], closed: ch.closed };
    return { shape, arcsFromLines: 0, circle: false };
  }
  const circ = asCircle(ch, tol);
  if (circ)
    return {
      shape: { kind: 'circle', c: circ.c, r: circ.r },
      arcsFromLines: circ.fromLines ? 1 : 0,
      circle: true,
    };
  const open = ch.closed ? [...ch.points, ch.points[0] as Vec2] : ch.points;
  const runs = arcsFromRuns(open, ch.bulges, tol);
  const merged = mergeArcs(runs.points, runs.bulges, tol);
  if (ch.closed) merged.points.pop();
  const again = { points: merged.points, bulges: merged.bulges, closed: ch.closed };
  const c2 = asCircle(again, tol);
  if (c2) return { shape: { kind: 'circle', c: c2.c, r: c2.r }, arcsFromLines: runs.count, circle: true };
  if (!ch.closed && merged.bulges.length === 1)
    return {
      shape: single(merged.points[0] as Vec2, merged.points[1] as Vec2, merged.bulges[0] as number),
      arcsFromLines: runs.count,
      circle: false,
    };
  return { shape: { kind: 'polyline', ...again }, arcsFromLines: runs.count, circle: false };
}
