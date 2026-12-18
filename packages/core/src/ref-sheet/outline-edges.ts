// Hrany pro obrysy listu (navrh-pdf-podklad 4.5, PM3): úsečky a oblouky kresby rozdělené v průsečících
// a T-stycích (konec jedné čáry na jiné čáře), aby z nich šly poskládat uzavřené plochy. Oblouk = úsek
// s vyboulením k = tan(úhel/4) jako BulgePath (kladné proti směru hodin). Vše v mm papíru.
import { segOf, segPoint, type PathSeg } from '../geometry/bulge-path.ts';
import { intersect, type Carrier } from '../geometry/carrier.ts';
import { dist, dot, norm, sub, type Vec2 } from '../geometry/vec.ts';
import type { RefItem } from './types.ts';

/** Hrana: úsek z a do b s vyboulením k; src = id položky listu. */
export interface RefEdge {
  readonly a: Vec2;
  readonly b: Vec2;
  readonly k: number;
  readonly src: number;
}

const DEG = Math.PI / 180;
const MIN_LEN = 1e-6;
const TWO_PI = 2 * Math.PI;

/** Hrany položky kresby (text a výplň žádné; Bézierova křivka jako tětiva). */
export function itemEdges(it: RefItem): RefEdge[] {
  const e = (a: Vec2, b: Vec2, k = 0): RefEdge => ({ a, b, k, src: it.id });
  switch (it.kind) {
    case 'line':
    case 'curve':
      return [e(it.a, it.b)];
    case 'arc':
      return [e(it.a, it.b, Math.tan((it.sweep * DEG) / 4))];
    case 'circle': {
      const p0 = { x: it.c.x + it.r, y: it.c.y };
      const p1 = { x: it.c.x - it.r, y: it.c.y };
      return [e(p0, p1, 1), e(p1, p0, 1)];
    }
    case 'polyline': {
      const n = it.points.length;
      const m = it.closed ? n : n - 1;
      return Array.from({ length: Math.max(0, m) }, (_, i) =>
        e(it.points[i] as Vec2, it.points[(i + 1) % n] as Vec2, it.bulges[i] ?? 0),
      );
    }
    default:
      return [];
  }
}

const carrier = (s: PathSeg): Carrier =>
  s.arc
    ? { kind: 'circle', c: s.arc.center, r: s.arc.radius }
    : { kind: 'line', p: s.a, d: norm(sub(s.b, s.a)) };

/** Poloha bodu na úseku 0..1 (u oblouku podíl středového úhlu), nebo null, je-li dál než tol. */
export function paramOn(s: PathSeg, p: Vec2, tol: number): number | null {
  if (!s.arc) {
    const d = sub(s.b, s.a);
    const l2 = dot(d, d);
    if (l2 < MIN_LEN) return null;
    const t = dot(sub(p, s.a), d) / l2;
    const q = { x: s.a.x + d.x * t, y: s.a.y + d.y * t };
    const slack = tol / Math.sqrt(l2);
    return dist(p, q) <= tol && t >= -slack && t <= 1 + slack ? Math.min(1, Math.max(0, t)) : null;
  }
  const { center: c, radius: r, sweep } = s.arc;
  if (Math.abs(dist(p, c) - r) > tol) return null;
  const a0 = Math.atan2(s.a.y - c.y, s.a.x - c.x);
  const raw = (Math.atan2(p.y - c.y, p.x - c.x) - a0) * Math.sign(sweep);
  // Úhel od začátku ve směru oblouku, 0..2π.
  const d = ((raw % TWO_PI) + TWO_PI) % TWO_PI;
  const t = d / Math.abs(sweep);
  if (t <= 1 + tol / (r * Math.abs(sweep))) return Math.min(1, t);
  return (TWO_PI - d) * r <= tol ? 0 : null;
}

interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
function segBox(s: PathSeg, tol: number): Box {
  if (!s.arc)
    return {
      x0: Math.min(s.a.x, s.b.x) - tol,
      y0: Math.min(s.a.y, s.b.y) - tol,
      x1: Math.max(s.a.x, s.b.x) + tol,
      y1: Math.max(s.a.y, s.b.y) + tol,
    };
  const { center: c, radius: r } = s.arc;
  return { x0: c.x - r - tol, y0: c.y - r - tol, x1: c.x + r + tol, y1: c.y + r + tol };
}

/** Místa dělení dvou úseků: průsečíky nosných křivek a konce ležící na druhém úseku (T-styk). */
function cutsOf(s: PathSeg, u: PathSeg, tol: number): [number[], number[]] {
  const ts: number[] = [];
  const us: number[] = [];
  const pts = [...intersect(carrier(s), carrier(u)), s.a, s.b, u.a, u.b];
  for (const p of pts) {
    const t = paramOn(s, p, tol);
    const v = t === null ? null : paramOn(u, p, tol);
    if (t !== null && v !== null) {
      ts.push(t);
      us.push(v);
    }
  }
  return [ts, us];
}

/** Úsek mezi polohami t0 a t1 (body přepočtené na křivku). */
function piece(s: PathSeg, src: number, t0: number, t1: number): RefEdge {
  const a = t0 === 0 ? s.a : segPoint(s, t0).p;
  const b = t1 === 1 ? s.b : segPoint(s, t1).p;
  const k = s.arc ? Math.tan((s.arc.sweep * (t1 - t0)) / 4) : 0;
  return { a, b, k, src };
}

/** Hrany rozdělené ve všech vzájemných průsečících a T-stycích (tol = mm papíru). */
export function splitEdges(edges: readonly RefEdge[], tol: number): RefEdge[] {
  const segs = edges.map((e) => segOf(e.a, e.b, e.k));
  const boxes = segs.map((s) => segBox(s, tol));
  const cuts: number[][] = segs.map(() => []);
  const order = boxes.map((_, i) => i).sort((i, j) => (boxes[i] as Box).x0 - (boxes[j] as Box).x0);
  for (let oi = 0; oi < order.length; oi++) {
    const i = order[oi] as number;
    const bi = boxes[i] as Box;
    for (let oj = oi + 1; oj < order.length; oj++) {
      const j = order[oj] as number;
      const bj = boxes[j] as Box;
      if (bj.x0 > bi.x1) break;
      if (bj.y0 > bi.y1 || bj.y1 < bi.y0) continue;
      const [ti, tj] = cutsOf(segs[i] as PathSeg, segs[j] as PathSeg, tol);
      cuts[i]?.push(...ti);
      cuts[j]?.push(...tj);
    }
  }
  return segs.flatMap((s, i) => {
    if (s.length < tol) return [];
    const step = tol / s.length;
    const ts = [0, ...(cuts[i] ?? []).filter((t) => t > step && t < 1 - step).sort((a, b) => a - b), 1];
    const keep = ts.filter((t, n) => n === 0 || t === 1 || t - (ts[n - 1] as number) > step);
    const src = (edges[i] as RefEdge).src;
    return keep.slice(1).map((t, n) => piece(s, src, keep[n] as number, t));
  });
}
