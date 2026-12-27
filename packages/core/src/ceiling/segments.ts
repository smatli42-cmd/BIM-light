// Počítání s úsečkami obrysů podhledu: hrany ploch, vzdálenost bodu a místa, kde hranu dělí jiná hrana.
import type { PlanePolygon } from '../covering/polygon.ts';
import { cross, dist, sub, type Vec2 } from '../geometry/index.ts';
import { pointInPolygon } from '../selection/pick.ts';

export type Segment = readonly [Vec2, Vec2];

export const ringsOf = (polys: readonly PlanePolygon[]): (readonly Vec2[])[] =>
  polys.flatMap((p) => [p.outer, ...p.holes]);
export const edgesOf = (ring: readonly Vec2[]): Segment[] =>
  ring.map((a, i) => [a, ring[(i + 1) % ring.length] as Vec2]);
export const lerp = (a: Vec2, b: Vec2, t: number): Vec2 => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
});

export const insidePolys = (p: Vec2, polys: readonly PlanePolygon[]): boolean =>
  polys.some((q) => pointInPolygon(p, q.outer) && !q.holes.some((h) => pointInPolygon(p, h)));

/** Vzdálenost bodu od úsečky (mm). */
export function toSegment(p: Vec2, [a, b]: Segment): number {
  const d = sub(b, a);
  const l2 = d.x * d.x + d.y * d.y || 1;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * d.x + (p.y - a.y) * d.y) / l2));
  return dist(p, lerp(a, b, t));
}

/** Místa na úsečce a–b (0–1), kde ji kříží nebo se jí dotýká hrana c–d. */
function meets([a, b]: Segment, [c, d]: Segment): number[] {
  const [r, s] = [sub(b, a), sub(d, c)];
  const len2 = r.x * r.x + r.y * r.y || 1;
  const along = (p: Vec2) => ((p.x - a.x) * r.x + (p.y - a.y) * r.y) / len2;
  const k = cross(r, s);
  if (Math.abs(k) < 1e-6 * Math.sqrt(len2) * (Math.hypot(s.x, s.y) || 1)) return [along(c), along(d)];
  const u = cross(sub(c, a), r) / k;
  return u < -1e-9 || u > 1 + 1e-9 ? [] : [cross(sub(c, a), s) / k];
}

/** Hrana rozdělená v místech, kde se potkává s jinými hranami (úseky pod 1 mm vypadnou). */
export function splitBy(e: Segment, others: readonly Segment[]): Segment[] {
  const [a, b] = e;
  const cuts = others.flatMap((o) => meets(e, o)).filter((t) => t > 1e-6 && t < 1 - 1e-6);
  const ts = [0, ...cuts.sort((x, y) => x - y), 1];
  const out: Segment[] = [];
  for (let i = 0; i + 1 < ts.length; i++) {
    const [p, q] = [lerp(a, b, ts[i] as number), lerp(a, b, ts[i + 1] as number)];
    if (dist(p, q) >= 1) out.push([p, q]);
  }
  return out;
}
