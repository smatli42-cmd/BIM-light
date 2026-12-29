// Odstupy stavby od hranic řešeného pozemku (navrh-situace 6.4, S2 bod 3): počítají se z modelu při každém kreslení
// (základ 4), takže se po posunu domu nebo změně polohy samy přepíšou. Měří se od obrysu stěn kolmo k hranici,
// nebo k rohu pozemku, když je blíž.
import { difference, planePolygon, polygonsArea, unionRings } from '../covering/polygon.ts';
import { vec, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { Parcel } from '../terrain/types.ts';
import { toPlan, type PlanFrame } from './frame.ts';
import { insideRings } from './geometry.ts';
import { siteHouse } from './house.ts';

export interface Setback {
  /** Bod na obrysu stavby a pata kolmice na hranici, nebo roh pozemku (mm situace). */
  readonly from: Vec2;
  readonly to: Vec2;
  /** Vzdálenost v mm. */
  readonly distance: number;
  /** Parcela za hranicí; null = neznámá. */
  readonly beyond: Parcel | null;
}

export interface Setbacks {
  readonly list: readonly Setback[];
  /** Stavba přesahuje hranici řešeného pozemku. */
  readonly crosses: boolean;
}

/** Lom hranice, od kterého začíná její další strana (°). */
const CORNER = 20;
/** Kratší strana (mm) je zalomení mapy, ne strana pozemku. */
const MIN_SIDE = 1500;
/** Menší díra (mm²) je nepřesnost mapy, ne cizí parcela. */
const MIN_HOLE = 1_000_000;
/** Víc kót by výkres jen zakrylo. */
const MAX_DIMS = 12;
/** Vzdálenosti lišící se o méně (mm) jsou stejné: strana domu je rovnoběžná s hranicí. */
const EVEN = 5;

type Edge = readonly [Vec2, Vec2];
const edges = (r: readonly Vec2[]): Edge[] => r.map((a, i) => [a, r[(i + 1) % r.length] as Vec2]);
const length = ([a, b]: Edge) => Math.hypot(b.x - a.x, b.y - a.y);
const angle = ([a, b]: Edge) => Math.atan2(b.y - a.y, b.x - a.x);

/** Strany pozemku: po sobě jdoucí úseky hranice bez výrazného lomu. */
function sidesOf(ring: readonly Vec2[]): Edge[][] {
  const all = edges(ring).filter((e) => length(e) > 1);
  const turn = (a: Edge, b: Edge) => {
    const d = Math.abs(angle(a) - angle(b)) % (2 * Math.PI);
    return (Math.min(d, 2 * Math.PI - d) * 180) / Math.PI;
  };
  const start = all.findIndex((e, i) => turn(all.at(i - 1) as Edge, e) > CORNER);
  if (start < 0) return [all];
  const out: Edge[][] = [];
  [...all.slice(start), ...all.slice(0, start)].forEach((e, i, list) => {
    if (!i || turn(list[i - 1] as Edge, e) > CORNER) out.push([e]);
    else (out.at(-1) as Edge[]).push(e);
  });
  return out.filter((s) => s.reduce((l, e) => l + length(e), 0) >= MIN_SIDE);
}

/** Kolmý průmět bodu na úsečku; pata mimo ni null. */
function foot(p: Vec2, [a, b]: Edge): Vec2 | null {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const l2 = dx * dx + dy * dy;
  const t = l2 ? ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2 : -1;
  return t < 0 || t > 1 ? null : vec(a.x + t * dx, a.y + t * dy);
}

interface Pair {
  readonly from: Vec2;
  readonly to: Vec2;
  readonly d: number;
}

/** Kolmice mezi hranou stavby a úsekem hranice: z rohů stavby na hranici a z lomů hranice na stavbu. */
function perpendiculars(wall: Edge, side: Edge): Pair[] {
  const pair = (from: Vec2, to: Vec2 | null): Pair[] =>
    to ? [{ from, to, d: Math.hypot(to.x - from.x, to.y - from.y) }] : [];
  return [
    ...wall.flatMap((p) => pair(p, foot(p, side))),
    ...side.flatMap((p) => {
      const q = foot(p, wall);
      return q ? [{ from: q, to: p, d: Math.hypot(p.x - q.x, p.y - q.y) }] : [];
    }),
  ];
}

const mean = (pts: readonly Vec2[]) =>
  vec(pts.reduce((s, p) => s + p.x, 0) / pts.length, pts.reduce((s, p) => s + p.y, 0) / pts.length);

/** Protnou se úsečky (stavba hranici překračuje)? */
function meets([a, b]: Edge, [c, d]: Edge): boolean {
  const side = (p: Vec2, q: Vec2, x: Vec2) =>
    Math.sign((q.x - p.x) * (x.y - p.y) - (q.y - p.y) * (x.x - p.x));
  return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
}

/** Nejbližší roh stavby ke konci strany pozemku. */
function toCorner(walls: readonly Edge[], side: readonly Edge[]): Pair | null {
  const all = side
    .flat()
    .flatMap((to) =>
      walls.map(([from]): Pair => ({ from, to, d: Math.hypot(to.x - from.x, to.y - from.y) })),
    );
  return all.reduce<Pair | null>((b, p) => (b && b.d <= p.d ? b : p), null);
}

/**
 * Nejkratší kolmá vzdálenost stavby od strany pozemku; u rovnoběžných čar uprostřed překryvu. Když je stavba blíž
 * k rohu pozemku než po kolmici (kolmice z bližšího rohu domu stranu mine), platí ta kratší vzdálenost. Strana, kterou
 * stavba překračuje, odstup nemá (zkušební stavby 6-6).
 */
function nearest(walls: readonly Edge[], side: readonly Edge[]): Pair | null {
  if (walls.some((w) => side.some((s) => meets(w, s)))) return null;
  let best: Pair[] = [];
  let least = Infinity;
  for (const s of side)
    for (const w of walls) {
      const pairs = perpendiculars(w, s);
      const d = Math.min(...pairs.map((p) => p.d));
      if (d >= least - EVEN) continue;
      least = d;
      best = pairs.filter((p) => p.d - d < EVEN);
    }
  if (!best.length) return null;
  const corner = toCorner(walls, side);
  if (corner && corner.d < least - EVEN) return corner;
  const [from, to] = [mean(best.map((p) => p.from)), mean(best.map((p) => p.to))];
  return { from, to, d: least };
}

/** Vede kóta celá po pozemku a mimo stavbu? */
const free = ({ from, to }: Pair, plot: readonly (readonly Vec2[])[], house: readonly (readonly Vec2[])[]) =>
  [0.02, 0.25, 0.5, 0.75, 0.98].every((t) => {
    const p = vec(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t);
    return insideRings(p, plot) && !house.some((h) => insideRings(p, [h]));
  });

/** Řešené pozemky jako plochy; cizí parcela uvnitř zůstane dírou, vlastní ji vyplní. */
function plotsOf(own: readonly Parcel[], g: PlanFrame) {
  const rings = own.map((p) => p.rings.map((r) => r.map((q) => toPlan(g, q))));
  const outers = rings.map((r) => r[0] ?? []);
  const foreign = rings.flatMap((r, i) =>
    r.slice(1).flatMap((hole) =>
      difference(
        planePolygon(hole),
        outers.filter((_, j) => j !== i),
      ),
    ),
  );
  const cut = foreign.filter((p) => polygonsArea([p]) > MIN_HOLE).map((p) => p.outer);
  const plots = unionRings(outers);
  return cut.length ? difference(plots, cut) : plots;
}

function compute(m: Model, g: PlanFrame): Setbacks {
  const parcels = m.site?.parcels ?? [];
  const own = parcels.filter((p) => p.role === 'subject');
  const outlines = siteHouse(m, g)?.outlines ?? [];
  if (!own.length || !outlines.length) return { list: [], crosses: false };
  const plots = plotsOf(own, g);
  const others = parcels.filter((p) => p.role !== 'subject');
  const rings = new Map(others.map((p) => [p, p.rings.map((r) => r.map((q) => toPlan(g, q)))]));
  /** Parcela hned za patou kolmice. */
  const beyond = ({ from, to, d }: Pair) => {
    const p = vec(to.x + ((to.x - from.x) / d) * 200, to.y + ((to.y - from.y) / d) * 200);
    return others.find((o) => insideRings(p, rings.get(o) ?? [])) ?? null;
  };
  const list = plots.flatMap(({ outer, holes }) => {
    const plot = [outer, ...holes];
    const house = outlines.filter((o) => o.some((p) => insideRings(p, plot)));
    const walls = house.flatMap(edges);
    return plot.flatMap(sidesOf).flatMap((side): Setback[] => {
      const p = nearest(walls, side);
      if (!p || p.d < 1 || !free(p, plot, house)) return [];
      return [{ from: p.from, to: p.to, distance: Math.round(p.d), beyond: beyond(p) }];
    });
  });
  const inside = (p: Vec2) => plots.some((q) => insideRings(p, [q.outer, ...q.holes]));
  const crosses =
    outlines.some((o) => o.some((p) => !inside(p))) ||
    plots.some((q) => q.holes.some((h) => h.some((p) => outlines.some((o) => insideRings(p, [o])))));
  return { list: list.sort((a, b) => a.distance - b.distance).slice(0, MAX_DIMS), crosses };
}

const memo = new WeakMap<object, { key: readonly unknown[]; out: Setbacks }>();

/** Odstupy stavby od stran řešeného pozemku, nejkratší první (`g` = natočení pohledu, chybí = sever nahoře). */
export function setbacks(m: Model, g: PlanFrame = m.project.georef): Setbacks {
  const key = [m.site?.parcels, siteHouse(m, g)];
  const known = memo.get(g);
  if (known?.key.every((v, i) => v === key[i])) return known.out;
  const out = compute(m, g);
  memo.set(g, { key, out });
  return out;
}
