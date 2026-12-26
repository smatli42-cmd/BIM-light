// Volné okraje podhledu v půdorysu: části obrysu, které neleží na líci stěny ani uvnitř ní. Kreslí se čárkovaně
// a dá se za ně podhled vybrat; podhled přes celou místnost v půdorysu žádnou čáru nemá.
import type { PlanePolygon } from '../covering/polygon.ts';
import { cross, dist, sub, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { roomPolys, sharesSpace, solvedCeiling, solvedCeilings, type CeilingSolved } from './solve.ts';
import { isSelectable } from '../view/selectable.ts';
import type { View } from '../view/types.ts';

/** Okraj blíž k líci stěny leží na ní (mm). */
const ON_WALL = 1;

const ringsOf = (polys: readonly PlanePolygon[]) => polys.flatMap((p) => [p.outer, ...p.holes]);
const edges = (ring: readonly Vec2[]) =>
  ring.map((a, i) => [a, ring[(i + 1) % ring.length] as Vec2] as const);
const lerp = (a: Vec2, b: Vec2, t: number): Vec2 => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

/** Vzdálenost bodu od úsečky a poměr jeho průmětu na ní. */
function toSegment(p: Vec2, a: Vec2, b: Vec2): number {
  const d = sub(b, a);
  const l2 = d.x * d.x + d.y * d.y || 1;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * d.x + (p.y - a.y) * d.y) / l2));
  return dist(p, lerp(a, b, t));
}

/** Místa na úsečce a–b (0–1), kde ji kříží nebo se jí dotýká hrana c–d. */
function meets(a: Vec2, b: Vec2, c: Vec2, d: Vec2): number[] {
  const [r, s] = [sub(b, a), sub(d, c)];
  const len2 = r.x * r.x + r.y * r.y || 1;
  const along = (p: Vec2) => ((p.x - a.x) * r.x + (p.y - a.y) * r.y) / len2;
  const k = cross(r, s);
  if (Math.abs(k) < 1e-6 * Math.sqrt(len2) * (Math.hypot(s.x, s.y) || 1)) return [along(c), along(d)];
  const u = cross(sub(c, a), r) / k;
  return u < -1e-9 || u > 1 + 1e-9 ? [] : [cross(sub(c, a), s) / k];
}

/** Úseky hrany uvnitř místností mimo líce stěn. */
function freeParts(a: Vec2, b: Vec2, rooms: readonly PlanePolygon[]): Vec2[][] {
  const walls = ringsOf(rooms).flatMap(edges);
  const cuts = walls.flatMap(([c, d]) => meets(a, b, c, d)).filter((t) => t > 1e-6 && t < 1 - 1e-6);
  const ts = [0, ...cuts.sort((x, y) => x - y), 1];
  const out: Vec2[][] = [];
  for (let i = 0; i + 1 < ts.length; i++) {
    const [t0, t1] = [ts[i] as number, ts[i + 1] as number];
    const mid = lerp(a, b, (t0 + t1) / 2);
    const inside = rooms.some(
      (p) => pointInPolygon(mid, p.outer) && !p.holes.some((h) => pointInPolygon(mid, h)),
    );
    if (!inside || (t1 - t0) * dist(a, b) < ON_WALL) continue;
    if (walls.some(([c, d]) => toSegment(mid, c, d) < ON_WALL)) continue;
    const last = out[out.length - 1];
    const [p, q] = [lerp(a, b, t0), lerp(a, b, t1)];
    if (last && dist(last[1] as Vec2, p) < 0.01) last[1] = q;
    else out.push([p, q]);
  }
  return out;
}

/** Volné okraje spočítaného podhledu jako úsečky; mimo místnosti celý obrys. */
export function ceilingEdges2d(m: Model, s: CeilingSolved): Vec2[][] {
  const list = s.regions.flatMap((r) => ringsOf(r.polygons)).flatMap(edges);
  if (!s.room) return list.map(([a, b]) => [a, b]);
  const rooms = Object.values(m.rooms).flatMap((r) => (sharesSpace(s.ceiling, r) ? roomPolys(m, r) : []));
  return list.flatMap(([a, b]) => freeParts(a, b, rooms));
}

export function ceilingEdgeLines(m: Model, id: Id): Vec2[][] {
  const s = solvedCeiling(m, id);
  return s ? ceilingEdges2d(m, s) : [];
}

/** Obrysy podhledu v půdorysu (zvýraznění výběru). */
export const ceilingOutlines = (m: Model, id: Id): Vec2[][] =>
  (solvedCeiling(m, id)?.regions ?? []).flatMap((r) => ringsOf(r.polygons)).map((r) => [...r]);

const edgeCache = new WeakMap<Model, Map<Id, Vec2[][]>>();

/** Volné okraje podhledu, jednou pro model (čte je každý pohyb myši). */
function edgesOnce(m: Model, s: CeilingSolved): Vec2[][] {
  const known = edgeCache.get(m) ?? new Map<Id, Vec2[][]>();
  edgeCache.set(m, known);
  const list = known.get(s.ceiling.id) ?? ceilingEdges2d(m, s);
  known.set(s.ceiling.id, list);
  return list;
}

/** Podhledy, jejichž volný okraj leží u bodu (klik v půdorysu). */
export const ceilingEdgesAt = (m: Model, view: View, p: Vec2, tolerance: number): Id[] =>
  solvedCeilings(m)
    .filter((s) => isSelectable(m, view, s.ceiling.id))
    .filter((s) => edgesOnce(m, s).some(([a, b]) => toSegment(p, a as Vec2, b as Vec2) <= tolerance))
    .map((s) => s.ceiling.id);

/** Podhledy nad bodem v pohledu (nástroj Podhled, informace o místnosti), nejnižší první. */
export const ceilingsOver = (m: Model, view: View, p: Vec2): Id[] =>
  solvedCeilings(m)
    .filter((s) => isSelectable(m, view, s.ceiling.id))
    .filter((s) =>
      s.plan.some((q) => pointInPolygon(p, q.outer) && !q.holes.some((h) => pointInPolygon(p, h))),
    )
    .sort((a, b) => a.bottom - b.bottom)
    .map((s) => s.ceiling.id);
