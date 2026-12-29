// Kde přesah štítu leží nad krytinou sousední nižší roviny a kde tam končí (overlap-cut.ts), pro to, co jde po
// hranách střechy: závětrná lišta, okapnice, prkno a žlab, půdorys a výkaz (fronta R2812-7). Jen výpočet.
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { clipSolid } from './holes.ts';
import type { RoofLine } from './lines.ts';
import { gablesOver, pairsOf, zOf, type OverlapPair } from './overlap-cut.ts';
import type { RoofGeometry } from './planes.ts';
import { roofSolids } from './solids.ts';
import type { Roof } from './types.ts';

type Cut = OverlapPair['beyond'];
const side = (k: Cut, p: Vec2) => k.n.x * p.x + k.n.y * p.y - k.c;
const zone = (o: OverlapPair): Cut[] => [o.beyond, ...o.under];

/** Přesahy štítů nad nižšími rovinami; u střechy bez odskoku prázdné hned (tělesa se nepočítají). */
export function overlapPairs(model: Model, roof: Roof, geo: RoofGeometry): readonly OverlapPair[] {
  return geo.planes.some((p) => gablesOver(geo, p).length) ? pairsOf(geo, roofSolids(model, roof, geo)) : [];
}

const at = (a: Vec3, b: Vec3, t: number): Vec3 => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
  z: a.z + (b.z - a.z) * t,
});

/** Kde se po úsečce změní znaménko hodnoty `f` (lineární po délce). */
const zero = (f: (p: Vec3) => number, a: Vec3, b: Vec3): number[] => {
  const [u, v] = [f(a), f(b)];
  return u < 0 === v < 0 ? [] : [u / (u - v)];
};

/** Hrana rozdělená podle stavu `of` (v půli úseku) v bodech `cuts`; sousední úseky téhož stavu zůstanou celé. */
function split<S>(l: RoofLine, cuts: readonly number[], of: (p: Vec3) => S): [RoofLine, S][] {
  const ts = [0, ...cuts, 1].sort((x, y) => x - y);
  const len = Math.hypot(l.b.x - l.a.x, l.b.y - l.a.y);
  const parts: [number, number, S][] = [];
  ts.slice(1).forEach((t1, i) => {
    const t0 = ts[i] as number;
    if ((t1 - t0) * len < 1) return;
    const s = of(at(l.a, l.b, (t0 + t1) / 2));
    const last = parts.at(-1);
    if (last && last[2] === s) last[1] = t1;
    else parts.push([t0, t1, s]);
  });
  if (parts.length === 1) return [[l, (parts[0] as [number, number, S])[2]]];
  return parts.map(([t0, t1, s]) => [
    { ...l, a: t0 > 0 ? at(l.a, l.b, t0) : l.a, b: t1 < 1 ? at(l.a, l.b, t1) : l.b },
    s,
  ]);
}

const ownEdge = (l: RoofLine, o: OverlapPair) =>
  (l.kind === 'eave' || l.kind === 'gable') && !l.abut && l.planes[0] === o.plane;

/** Hrany střechy bez úseků, kde přesah nad nižší střechou skončil. */
export function endedLines(pairs: readonly OverlapPair[], lines: readonly RoofLine[]): readonly RoofLine[] {
  return pairs.reduce<readonly RoofLine[]>((all, o) => {
    const { end } = o;
    if (!end) return all;
    const gone = (p: Vec3) => side(end, p) < 0 && zone(o).every((k) => side(k, p) > 0);
    return all.flatMap((l) => {
      if (!ownEdge(l, o)) return [l];
      const cuts = [...zone(o), end].flatMap((k) => zero((p) => side(k, p), l.a, l.b));
      return split(l, cuts, gone).flatMap(([x, out]) => (out ? [] : [x]));
    });
  }, lines);
}

/** Půdorys přesahu roviny (obrys `poly`), který nad nižší střechou skončil. */
export function endedAreas<T extends Vec3>(
  pairs: readonly OverlapPair[],
  plane: number,
  poly: readonly T[],
): Vec3[][] {
  return pairs.flatMap((o) => {
    if (o.plane !== plane || !o.end) return [];
    const gone = { n: { x: -o.end.n.x, y: -o.end.n.y }, c: -o.end.c };
    const out = [...(o.strip ? [o.strip.limit] : []), ...zone(o), gone].reduce<Vec3[]>(
      (p, k) => clipSolid(p, p, k).top,
      [...poly],
    );
    return out.length >= 3 ? [out] : [];
  });
}

/** Průřez po hraně nad krytinou nižší roviny: volný, zčásti v ní, nebo celý pod ní. */
export type Clearance = 'free' | 'partly' | 'under';

/** Dovolený dotyk (mm). */
const TOUCH = 0.5;

/** Hrana rozdělená podle toho, jak je nad krytinou nižší roviny průřez `section` (s ven ve směru `out`, dz nahoru). */
export function clearParts(
  o: OverlapPair,
  l: RoofLine,
  out: Vec2,
  section: readonly Vec2[],
): [RoofLine, Clearance][] {
  if (!ownEdge(l, o)) return [[l, 'free']];
  const vertex = (q: Vec2) => (p: Vec3) => ({ x: p.x + out.x * q.x, y: p.y + out.y * q.x, z: p.z + q.y });
  const over = section.map(vertex);
  const gap = (v: (p: Vec3) => Vec3) => (p: Vec3) => v(p).z - zOf(o.top, v(p)) + TOUCH;
  const cuts = over.flatMap((v) => [
    ...zone(o).flatMap((k) => zero((p) => side(k, v(p)), l.a, l.b)),
    ...zero(gap(v), l.a, l.b),
  ]);
  return split(l, cuts, (p): Clearance => {
    const inside = over.filter((v) => zone(o).every((k) => side(k, v(p)) > 0));
    const low = inside.filter((v) => gap(v)(p) < 0).length;
    return !low ? 'free' : low === section.length ? 'under' : 'partly';
  });
}
