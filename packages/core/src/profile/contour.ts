// Geometrie obrysu profilu (navrh-atyp-nabytek-2 3.2, převzato z A3a do ED5): převod na lomenou čáru 2D kresby
// (úseky s oblouky), rozložené body, plocha, obalový obdélník, bod uvnitř, křížení hran, orientace kruhů.
// Čistá geometrie v mm průřezu.
import { pathPoints, draftSignedArea } from '../drafting/path.ts';
import type { DraftPath } from '../drafting/types.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Box2, Contour } from './types.ts';

/** Kruh obrysu (vnější nebo otvor) jako uzavřená lomená čára 2D kresby. */
export const ringPath = (c: Contour): DraftPath => ({
  points: c.points,
  bulges: c.points.map((_, i) => c.bulges[i] ?? 0),
  closed: true,
});

/** Kruhy obrysu: 0 = vnější, 1… = otvory. */
export const contourRings = (c: Contour): Contour[] => [
  { points: c.points, bulges: c.bulges },
  ...(c.holes ?? []),
];

/** Body kruhu po rozložení oblouků (pro kresbu, plochu a bod uvnitř). */
export const ringPolygon = (c: Contour): Vec2[] => pathPoints(ringPath(c));

/** Plocha obrysu bez otvorů (mm²). */
export function contourArea(c: Contour): number {
  const holes = (c.holes ?? []).reduce((s, h) => s + Math.abs(draftSignedArea(ringPath(h))), 0);
  return Math.max(0, Math.abs(draftSignedArea(ringPath(c))) - holes);
}

/** Obalový obdélník vnějšího obrysu (i s vyboulenými oblouky). */
export function contourBox(c: Contour): Box2 {
  const pts = ringPolygon(c);
  if (!pts.length) return { x0: 0, y0: 0, x1: 0, y1: 0 };
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}

/** Leží bod uvnitř mnohoúhelníku (sudý počet průsečíků paprsku)? */
export function pointInRing(p: Vec2, poly: readonly Vec2[]): boolean {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i] as Vec2;
    const b = poly[j] as Vec2;
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) hit = !hit;
  }
  return hit;
}

const cross = (o: Vec2, a: Vec2, b: Vec2) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

/** Průsečík úseček pq a rs uvnitř obou (dotyk ve vrcholu se nepočítá); null = neprotínají se. */
export function segmentsCrossAt(p: Vec2, q: Vec2, r: Vec2, s: Vec2): Vec2 | null {
  const [d1, d2, d3, d4] = [cross(p, q, r), cross(p, q, s), cross(r, s, p), cross(r, s, q)];
  if (!(d1 * d2 < -1e-9 && d3 * d4 < -1e-9)) return null;
  const t = d3 / (d3 - d4);
  return { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t };
}

const edges = (pts: readonly Vec2[]) => pts.map((p, i) => [p, pts[(i + 1) % pts.length] as Vec2] as const);

/** Místo, kde se kříží hrana mnohoúhelníku `a` s hranou `b`; null = nekříží se. */
export function ringsCrossAt(a: readonly Vec2[], b: readonly Vec2[]): Vec2 | null {
  const eb = edges(b);
  for (const [p, q] of edges(a))
    for (const [r, s] of eb) {
      const x = segmentsCrossAt(p, q, r, s);
      if (x) return x;
    }
  return null;
}

/** Místo, kde mnohoúhelník kříží sám sebe (nesousední hrany); null = nekříží. */
export function selfCrossAt(pts: readonly Vec2[]): Vec2 | null {
  const e = edges(pts);
  const n = e.length;
  for (let i = 0; i < n; i++)
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      const [p, q] = e[i] as readonly [Vec2, Vec2];
      const [r, s] = e[j] as readonly [Vec2, Vec2];
      const x = segmentsCrossAt(p, q, r, s);
      if (x) return x;
    }
  return null;
}

/** Křižuje se některá hrana mnohoúhelníku `a` s hranou `b`? */
export const ringsCross = (a: readonly Vec2[], b: readonly Vec2[]): boolean => ringsCrossAt(a, b) !== null;

/** Leží celý kruh `inner` uvnitř kruhu `outer`? Všechny body rozloženého obrysu uvnitř a žádná hrana přes
 * obrys (nekonvexní obrys: hrana mezi dvěma body uvnitř může přejít ven). */
export const ringInside = (inner: Contour, outer: Contour): boolean => {
  const poly = ringPolygon(outer);
  const pts = ringPolygon(inner);
  return pts.every((p) => pointInRing(p, poly)) && !ringsCross(pts, poly);
};

/** Kruh orientovaný proti směru hodin (vnější) nebo po směru (otvor); oblouky obrátí se směrem. */
export function orientedRing(c: Contour, ccw: boolean): Contour {
  const a = draftSignedArea(ringPath(c));
  if (a > 0 === ccw || Math.abs(a) < 1e-9) return { points: c.points, bulges: ringPath(c).bulges };
  const n = c.points.length;
  const points = c.points.map((_, i) => c.points[(n - i) % n] as Vec2);
  // Úsek i nového pořadí = obrácený úsek (n − 1 − i) původního, vyboulení s opačným znaménkem.
  const bulges = points.map((_, i) => -(c.bulges[(2 * n - 1 - i) % n] ?? 0));
  return { points, bulges };
}

/** Prázdný obrys (kreslený profil bez platného tvaru). */
export const EMPTY_CONTOUR: Contour = { points: [], bulges: [] };

export const isEmptyContour = (c: Contour): boolean => c.points.length < 2;

/** Obrys s vnějším kruhem proti směru hodin a otvory po směru (jednotný tvar pro kresbu a tělesa). */
export function normalizeContour(c: Contour): Contour {
  if (isEmptyContour(c)) return EMPTY_CONTOUR;
  const holes = (c.holes ?? []).map((h) => orientedRing(h, false));
  return { ...orientedRing(c, true), ...(holes.length && { holes }) };
}
