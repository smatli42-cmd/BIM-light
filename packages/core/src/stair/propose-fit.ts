// Geometrie návrhu tvaru schodiště (stair.propose, etapa K3b): stopa jako mnohoúhelníky, plocha mimo prostor,
// hlavní směr prostoru, vložení stopy do rohů prostoru a překryv s prostorem před dveřmi. Jen čte model.
import type { MultiPolygon } from 'polygon-clipping';
import { polygonClip } from '../covering/robust-clip.ts';
import { add, dot, mid, sub, vec, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { findWall } from '../wall/queries.ts';
import { openingZone } from './clash-geom.ts';
import { DOOR_REACH } from './clash.ts';
import type { StairZone } from './footprint.ts';
import type { StairGeometry } from './geometry.ts';
import { polygonArea } from './step-outline.ts';

export const r1 = (v: number) => Math.round(v * 10) / 10;
const ring = (p: readonly Vec2[]): [number, number][][] => [p.map((q) => [q.x, q.y] as [number, number])];
export const dirOf = (deg: number) => vec(Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180));

const areaOf = (res: MultiPolygon) =>
  res.reduce((a, q) => a + Math.abs(polygonArea((q[0] ?? []).slice(0, -1).map(([x, y]) => ({ x, y })))), 0);

/** Obrysy stupňů a podest (půdorysná stopa). */
export const outlines = (g: StairGeometry): Vec2[][] => [
  ...g.skeleton.steps.flatMap((x) => (x.outline ? [[...x.outline]] : [])),
  ...g.skeleton.landings.map((l) => [...l.outline]),
];

/** Plocha stopy mimo prostor (mm²). */
export function outside(polys: readonly Vec2[][], space: readonly Vec2[]): number {
  let a = 0;
  for (const p of polys) {
    try {
      a += areaOf(polygonClip.difference(ring(p), ring(space)));
    } catch {
      return Infinity;
    }
  }
  return a;
}

/** Směr nejdelší hrany prostoru (°). */
export function mainAngle(space: readonly Vec2[]): number {
  let best = { len: -1, deg: 0 };
  space.forEach((p, i) => {
    const d = sub(space[(i + 1) % space.length] as Vec2, p);
    const len = Math.hypot(d.x, d.y);
    if (len > best.len) best = { len, deg: (Math.atan2(d.y, d.x) * 180) / Math.PI };
  });
  return Math.round(best.deg * 1000) / 1000;
}

/** Posuny, které stopu (založenou z nástupu 0,0) vloží do rohů prostoru v soustavě směru výstupu. */
export function placements(polys: readonly Vec2[][], space: readonly Vec2[], deg: number): Vec2[] {
  const u = dirOf(deg);
  const v = vec(-u.y, u.x);
  const range = (pts: readonly Vec2[], axis: Vec2) => {
    const d = pts.map((p) => dot(p, axis));
    return [Math.min(...d), Math.max(...d)] as const;
  };
  const fp = polys.flat();
  const [fu, fv, su, sv] = [range(fp, u), range(fp, v), range(space, u), range(space, v)];
  const out: Vec2[] = [];
  for (const du of [su[0] - fu[0], su[1] - fu[1]])
    for (const dv of [sv[0] - fv[0], sv[1] - fv[1]])
      out.push(add(vec(u.x * du, u.y * du), vec(v.x * dv, v.y * dv)));
  return out;
}

export const shift = (polys: readonly Vec2[][], t: Vec2) => polys.map((p) => p.map((q) => add(q, t)));

/** Výstup = střed poslední hrany. */
export function exitOf(g: StairGeometry): Vec2 {
  const run = g.layout.runs[g.layout.runs.length - 1];
  const e = run?.edges[run.edges.length - 1];
  return e ? mid(e[0], e[1]) : vec(0, 0);
}

/** Prostor před dveřmi podlaží (obdélníky jako kontrola kolizí, hloubka DOOR_REACH). */
export function doorZones(m: Model, storeyId: string): Vec2[][] {
  return Object.values(m.openings).flatMap((o) => {
    const w =
      o.kind === 'through' && o.sill <= 50 && o.variant.kind === 'main' ? findWall(m, o.hostId) : null;
    const z = w && w.storeyId === storeyId ? openingZone(m, o, w, DOOR_REACH) : null;
    return z ? [z.rect] : [];
  });
}

/** Leží stopa v prostoru před dveřmi? */
export function hitsDoor(polys: readonly Vec2[][], zones: readonly Vec2[][]): boolean {
  return zones.some((z) =>
    polys.some((p) => {
      try {
        return areaOf(polygonClip.intersection(ring(p), ring(z))) > 100;
      } catch {
        return false;
      }
    }),
  );
}

/** Vzdálenost bodu od obrysu prostoru (mm). */
function toBoundary(p: Vec2, space: readonly Vec2[]): number {
  let best = Infinity;
  space.forEach((a, i) => {
    const b = space[(i + 1) % space.length] as Vec2;
    const d = sub(b, a);
    const t = Math.max(0, Math.min(1, dot(sub(p, a), d) / (dot(d, d) || 1)));
    best = Math.min(best, Math.hypot(p.x - a.x - d.x * t, p.y - a.y - d.y * t));
  });
  return best;
}

/** Zábradlí na volné straně: strana ramen, která neleží u hranice prostoru (u stěny je madlo věcí stěny). */
export function freeSide(
  zones: readonly StairZone[],
  space: readonly Vec2[],
): 'left' | 'right' | 'both' | 'none' {
  const flights = zones.filter((z) => z.kind === 'flight');
  const atWall = (side: 'left' | 'right') =>
    // Středy úseků okraje: konec ramene u příčné stěny neznamená, že bok leží u stěny.
    flights.some((z) => z[side].slice(1).some((q, i) => toBoundary(mid(z[side][i] as Vec2, q), space) <= 50));
  const [l, r] = [atWall('left'), atWall('right')];
  return l && r ? 'none' : l ? 'right' : r ? 'left' : 'both';
}
