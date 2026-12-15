// Geometrie obrysu profilu (navrh-atyp-nabytek-2 3.2): převod na lomenou čáru 2D kresby (úseky s oblouky),
// rozložené body, plocha, obalový obdélník, bod uvnitř, posun vrcholů. Čistá geometrie v mm průřezu.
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

/** Protínají se úsečky pq a rs v bodě uvnitř obou (dotyk ve vrcholu se nepočítá)? */
function segmentsCross(p: Vec2, q: Vec2, r: Vec2, s: Vec2): boolean {
  const [d1, d2, d3, d4] = [cross(p, q, r), cross(p, q, s), cross(r, s, p), cross(r, s, q)];
  return d1 * d2 < -1e-9 && d3 * d4 < -1e-9;
}

/** Křižuje se některá hrana mnohoúhelníku `a` s hranou `b`? */
export function ringsCross(a: readonly Vec2[], b: readonly Vec2[]): boolean {
  const edges = (pts: readonly Vec2[]) => pts.map((p, i) => [p, pts[(i + 1) % pts.length] as Vec2] as const);
  const eb = edges(b);
  return edges(a).some(([p, q]) => eb.some(([r, s]) => segmentsCross(p, q, r, s)));
}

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

const round = (v: number) => Math.round(v * 1e6) / 1e6;

/** Obrys s bodem kruhu `ring`, vrcholu `index` posunutým na `p`. */
export function withContourVertex(c: Contour, ring: number, index: number, p: Vec2): Contour {
  const set = (r: Contour): Contour => ({
    ...r,
    points: r.points.map((q, i) => (i === index ? { x: round(p.x), y: round(p.y) } : q)),
  });
  if (ring === 0) return { ...set(c), ...(c.holes && { holes: c.holes }) };
  return { ...c, holes: (c.holes ?? []).map((h, i) => (i === ring - 1 ? set(h) : h)) };
}

/** Všechny vrcholy (všech kruhů), pro které platí `pick`, posunuté o `d`. */
export function moveVertices(c: Contour, pick: (p: Vec2) => boolean, d: Vec2): Contour {
  const mv = (r: Contour): Contour => ({
    points: r.points.map((p) => (pick(p) ? { x: round(p.x + d.x), y: round(p.y + d.y) } : p)),
    bulges: r.bulges,
  });
  const holes = (c.holes ?? []).map(mv);
  return { ...mv(c), ...(holes.length && { holes }) };
}

/** Vrchol obrysu podle odkazu; null = už neexistuje. */
export function vertexAt(c: Contour, ring: number, index: number): Vec2 | null {
  return contourRings(c)[ring]?.points[index] ?? null;
}
