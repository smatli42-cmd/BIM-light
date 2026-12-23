// Geometrie parcel v situaci: místo čísla uvnitř plochy a délka společné hranice (navrh-situace 6.5, 6.6).
import { clipRect, polygonsArea, type PlanePolygon } from '../covering/polygon.ts';
import { vec, type Vec2 } from '../geometry/index.ts';
import { pointInRing } from '../profile/contour.ts';
import { boxOf, corners, type PlanBox } from './frame.ts';

type Ring = readonly Vec2[];

/** Leží bod v ploše (vnější obrys bez děr)? */
export const insideRings = (p: Vec2, rings: readonly Ring[]): boolean =>
  !!rings[0] && pointInRing(p, rings[0]) && !rings.slice(1).some((h) => pointInRing(p, h));

function toEdges(p: Vec2, rings: readonly Ring[]): number {
  let best = Infinity;
  for (const r of rings)
    r.forEach((a, i) => {
      const b = r[(i + 1) % r.length] as Vec2;
      const [dx, dy] = [b.x - a.x, b.y - a.y];
      const l2 = dx * dx + dy * dy;
      const t = l2 ? Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0;
      best = Math.min(best, (p.x - a.x - t * dx) ** 2 + (p.y - a.y - t * dy) ** 2);
    });
  return best;
}

/** Bod uvnitř plochy co nejdál od okrajů (na mřížce); plocha bez vnitřku null. */
export function innerPoint(rings: readonly Ring[], grid = 14): Vec2 | null {
  const b = boxOf(rings[0] ?? []);
  if (!b) return null;
  const [w, h] = [b.max.x - b.min.x, b.max.y - b.min.y];
  let best: Vec2 | null = null;
  let far = 0;
  for (let i = 0; i < grid; i++)
    for (let j = 0; j < grid; j++) {
      const p = vec(b.min.x + ((i + 0.5) / grid) * w, b.min.y + ((j + 0.5) / grid) * h);
      if (!insideRings(p, rings)) continue;
      const d = toEdges(p, rings);
      if (d > far) [best, far] = [p, d];
    }
  return best;
}

/** Místo čísla v části plochy, která je vidět ve výřezu; mimo výřez null. */
export function pointInFrame(rings: readonly Ring[], frame: PlanBox): Vec2 | null {
  const [outer, ...holes] = rings;
  if (!outer) return null;
  let cut: PlanePolygon[];
  try {
    cut = clipRect([{ outer, holes }], corners(frame));
  } catch {
    return null;
  }
  const big = cut.reduce<PlanePolygon | null>(
    (a, p) => (!a || polygonsArea([p]) > polygonsArea([a]) ? p : a),
    null,
  );
  return big && innerPoint([big.outer, ...big.holes]);
}

/** Odchylka (m), ve které se hranice dvou parcel ještě berou jako společné. */
const NEAR = 0.05;
type P2 = readonly [number, number];

/** Délka překryvu dvou úseček ležících na sobě (m). */
function overlap(a: P2, b: P2, c: P2, d: P2): number {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const l = Math.hypot(dx, dy);
  if (l < NEAR) return 0;
  const off = (p: P2) => Math.abs((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / l;
  if (off(c) > NEAR || off(d) > NEAR) return 0;
  const at = (p: P2) => ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l;
  const [t0, t1] = [at(c), at(d)];
  return Math.max(0, Math.min(l, Math.max(t0, t1)) - Math.max(0, Math.min(t0, t1)));
}

const rangeOf = (rings: readonly (readonly P2[])[]) => {
  const o = rings[0] ?? [];
  const of = (k: 0 | 1) => [Math.min(...o.map((p) => p[k])), Math.max(...o.map((p) => p[k]))] as const;
  return [of(0), of(1)] as const;
};

/** Délka společné hranice dvou parcel (m); jen dotyk rohem = 0. */
export function sharedLength(a: readonly (readonly P2[])[], b: readonly (readonly P2[])[]): number {
  const [ra, rb] = [rangeOf(a), rangeOf(b)];
  if ([0, 1].some((k) => ra[k as 0][0] > rb[k as 0][1] + NEAR || rb[k as 0][0] > ra[k as 0][1] + NEAR))
    return 0;
  let sum = 0;
  for (const r of a)
    r.forEach((p, i) => {
      const q = r[(i + 1) % r.length] as P2;
      for (const s of b) s.forEach((u, j) => (sum += overlap(p, q, u, s[(j + 1) % s.length] as P2)));
    });
  return sum;
}
