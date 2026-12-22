// Křivky DXF: úklid lomené čáry (zdvojené body, nulové úseky), volná křivka SPLINE (NURBS) a spojení hran obrysu
// šrafy. Volná křivka se uloží jako křivka z oblouků (jako Editor 2D, Rozhodl Code 36).
import { arcShapeOf, arcsThrough, fitPath } from '../drafting/curves.ts';
import type { DraftPath, DraftShape } from '../drafting/types.ts';
import { dist, type Vec2 } from '../geometry/index.ts';

const at = <T>(a: readonly T[], i: number): T => a[i] as T;

/** Bez zdvojených bodů; `eps` v jednotkách bodů. */
export function cleanPath(p: DraftPath, eps = 1e-9): DraftPath {
  const points: Vec2[] = [];
  const bulges: number[] = [];
  const n = p.points.length;
  for (let i = 0; i < n; i++) {
    const last = i === n - 1;
    if (last && !p.closed) points.push(at(p.points, i));
    else if (dist(at(p.points, i), at(p.points, (i + 1) % n)) > eps) {
      points.push(at(p.points, i));
      bulges.push(p.bulges[i] ?? 0);
    }
  }
  return { points, bulges, closed: p.closed };
}

/** Lomená čára jako nejjednodušší tvar (čára, oblouk, křivka); bez délky = null. */
export function pathShape(raw: DraftPath, eps = 1e-9): DraftShape | null {
  const p = cleanPath(raw, eps);
  const [a, b] = p.points;
  if (!a || !b) return null;
  if (p.points.length === 2) {
    const bulge = p.bulges[0] ?? 0;
    const both = p.closed && p.bulges.some((v) => Math.abs(v) > 1e-9);
    if (!both && Math.abs(bulge) < 1e-9) return { kind: 'line', a, b };
    if (!p.closed) return arcShapeOf({ kind: 'arc', start: a, end: b, bulge }) ?? { kind: 'line', a, b };
  }
  return { kind: 'polyline', path: p };
}

export const reversed = (p: DraftPath): DraftPath => ({
  points: [...p.points].reverse(),
  bulges: [...p.bulges].reverse().map((b) => -b),
  closed: p.closed,
});

/** Hrany obrysu (v pořadí) spojené do uzavřené křivky; hrana zapsaná obráceně se otočí. */
export function joinEdges(edges: readonly DraftPath[]): DraftPath | null {
  const points: Vec2[] = [];
  const bulges: number[] = [];
  let end: Vec2 | null = null;
  edges.forEach((raw, i) => {
    let e = raw;
    const [s, t] = [at(e.points, 0), at(e.points, e.points.length - 1)];
    const next = edges[i + 1];
    const ends = next ? [at(next.points, 0), at(next.points, next.points.length - 1)] : [];
    const near = (p: Vec2) => Math.min(...ends.map((q) => dist(p, q)));
    // První hranu otočí až druhá: navazovat má její konec.
    if (end ? dist(end, t) < dist(end, s) : next && near(s) < near(t)) e = reversed(e);
    for (const p of e.points.slice(0, -1)) points.push(p);
    for (const b of e.bulges) bulges.push(b);
    end = at(e.points, e.points.length - 1);
  });
  const first = points[0];
  if (!first || !end) return null;
  // Neuzavřený konec: obrys se dovře rovnou čarou (nulovou odstraní úklid).
  const p = cleanPath({ points: [...points, end], bulges: [...bulges, 0], closed: true }, 1e-6);
  return p.points.length > 2 || p.bulges.some((b) => Math.abs(b) > 1e-9) ? p : null;
}

export interface Nurbs {
  readonly degree: number;
  readonly knots: readonly number[];
  readonly control: readonly Vec2[];
  readonly weights: readonly number[];
  readonly fit: readonly Vec2[];
}

/** Bod křivky v parametru `t` v rozpětí `k` (de Boor, homogenní souřadnice). */
function deBoor(s: Nurbs, k: number, t: number): Vec2 {
  const d = Array.from({ length: s.degree + 1 }, (_, j) => {
    const i = j + k - s.degree;
    const w = s.weights[i] ?? 1;
    const p = at(s.control, i);
    return [p.x * w, p.y * w, w] as [number, number, number];
  });
  for (let r = 1; r <= s.degree; r++)
    for (let j = s.degree; j >= r; j--) {
      const lo = at(s.knots, j + k - s.degree);
      const span = at(s.knots, j + 1 + k - r) - lo;
      const u = span > 0 ? (t - lo) / span : 0;
      const [p, q] = [at(d, j - 1), at(d, j)];
      d[j] = [0, 1, 2].map((c) => (1 - u) * at(p, c) + u * at(q, c)) as [number, number, number];
    }
  const [x, y, w] = at(d, s.degree);
  return { x: x / w, y: y / w };
}

/** Oblouků na jedno rozpětí uzlů; krátká křivka má dohromady aspoň `MIN_ARCS`, ať drží tvar. */
const ARCS = 3;
const MIN_ARCS = 16;

/** Volná křivka jako křivka z oblouků; bez řídicích bodů přes body proložení; nečitelná = null. */
export function splinePath(s: Nurbs): DraftPath | null {
  const n = s.control.length;
  if (n < 2) return fitPath(s.fit);
  if (s.degree === 1) return { points: s.control, bulges: s.control.slice(1).map(() => 0), closed: false };
  const ok =
    s.degree >= 1 &&
    s.degree <= 10 &&
    n > s.degree &&
    s.knots.length === n + s.degree + 1 &&
    s.weights.every((w) => w > 0) &&
    s.knots.every((v, i) => i === 0 || v >= at(s.knots, i - 1));
  if (!ok) return fitPath(s.fit.length > 1 ? s.fit : s.control);
  const pts: Vec2[] = [];
  const steps = 2 * Math.max(ARCS, Math.ceil(MIN_ARCS / (n - s.degree)));
  for (let k = s.degree; k < n; k++) {
    const [a, b] = [at(s.knots, k), at(s.knots, k + 1)];
    if (b - a <= 1e-12) continue;
    if (!pts.length) pts.push(deBoor(s, k, a));
    for (let i = 1; i <= steps; i++) pts.push(deBoor(s, k, a + ((b - a) * i) / steps));
  }
  if (pts.length < 3) return null;
  const closed = dist(at(pts, 0), at(pts, pts.length - 1)) < 1e-9 * Math.max(1, dist(at(pts, 0), at(pts, 1)));
  return arcsThrough(pts, closed);
}
