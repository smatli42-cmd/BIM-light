// Hrany stupňů jednoho ramene kostry (navrh-schodiste-2 část 2.4 body 2 a 3). Přímé rameno (rovnoběžné přímé
// okraje): b = délka zóny / počet stupnic, hrany kolmo k ose přes dělicí body výstupní čáry; připíchnutá
// hrana stupně drží místo a stupně se dělí rovnoměrně mezi pevnými hranami. Pevné b (číslo) klade stupně od
// začátku zóny – co se nevejde, přečnívá a kontrola to ohlásí (žádné tiché prodloužení). Zóna, jejíž okraje
// zahýbají (K1c): výstupní čára ze dvou obecných okrajů podle ČSN 73 4130 nebo `division.walkline`, b po tětivě
// (E8), hrany přes dělicí body a v ohybu vyrovnané (winders.ts).
import { add, cross, dist, dot, mid, mul, norm, sub, type Vec2 } from '../geometry/index.ts';
import type { StairFlightZone, StairWalkline } from './footprint.ts';
import { flightDir, isArcFlight, isStraightFlight } from './footprint.ts';
import { arcInfoOf, buildArc, type ArcInfo } from './skeleton-arc.ts';
import { pinnedTreads } from './winder-pins.ts';
import { shapeFromEdges, type FlightShape, type WinderMethod } from './winders.ts';
import { fitChord } from './walk-edges.ts';

type Edge = readonly [Vec2, Vec2];

/** Rameno připravené k dělení: délka výstupní čáry je známá dřív než počet stupňů. */
export interface FlightFrame {
  readonly zone: StairFlightZone;
  readonly straight: boolean;
  /** Střed první hrany a směr výstupu na začátku a na konci. */
  readonly start: Vec2;
  readonly dir: Vec2;
  readonly endDir: Vec2;
  readonly width: number;
  /** Délka výstupní čáry zóny (mm). */
  readonly length: number;
  readonly shape: FlightShape | null;
  /** Rameno po oblouku (K4): stupně klíny mezi soustřednými okraji. */
  readonly arc?: boolean;
}

export interface BuiltFlight {
  /** Přední hrany k = 0…stupnic (levý bod, pravý bod). */
  readonly edges: readonly Edge[];
  /** Obrysy stupnic 1…: pravý okraj dopředu, levý zpět. */
  readonly outlines: readonly (readonly Vec2[])[];
  /** Šířka každé stupnice na výstupní čáře (mm). */
  readonly goings: readonly number[];
  readonly left: readonly Vec2[];
  readonly right: readonly Vec2[];
  readonly walk: readonly Vec2[];
  readonly narrowest: number | null;
  /** Vodorovný zbytek zóny za poslední hranou (pevné b kratší než zóna) – patří k podestě nad ramenem. */
  readonly rest: readonly Vec2[] | null;
  /** O kolik stupně přečnívají konec zóny (mm, pevné b). */
  readonly over: number;
  readonly ignoredPins: readonly number[];
  /** Údaje oblouku (rameno po oblouku, K4). */
  readonly arc?: ArcInfo;
}

export function flightFrame(z: StairFlightZone, walkline: StairWalkline = 'norm'): FlightFrame | string {
  const start = mid(z.left[0] as Vec2, z.right[0] as Vec2);
  const width = dist(z.left[0] as Vec2, z.right[0] as Vec2);
  const dir = flightDir(z);
  if (isArcFlight(z)) {
    const a = arcInfoOf(z, walkline);
    return {
      zone: z,
      straight: false,
      start,
      dir,
      endDir: a.endDir,
      width: a.width,
      length: a.length,
      shape: null,
      arc: true,
    };
  }
  if (isStraightFlight(z)) {
    const end = mid(z.left[1] as Vec2, z.right[1] as Vec2);
    const length = Math.max(0, dot(sub(end, start), dir));
    // Šířka kolmo k ose (začátek zóny může být šikmý).
    const w = Math.abs(cross(dir, sub(z.left[0] as Vec2, z.right[0] as Vec2)));
    return { zone: z, straight: true, start, dir, endDir: dir, width: w, length, shape: null };
  }
  const shape = shapeFromEdges(z.left, z.right, walkline);
  if (typeof shape === 'string') return shape;
  const n = shape.left.length;
  const endDir = norm(sub(shape.left[n - 1] as Vec2, shape.left[n - 2] as Vec2));
  return { zone: z, straight: false, start, dir, endDir, width, length: shape.walk.length, shape };
}

/** Kde leží výstupní čára v šířce přímého ramene: 0 = pravý okraj, 1 = levý. */
function walkFraction(w: StairWalkline, width: number): number {
  if (w === 'norm') return 0.5;
  const f =
    w.from === 'axis' ? 0.5 + w.offset / width : w.from === 'left' ? 1 - w.offset / width : w.offset / width;
  return Math.max(0, Math.min(1, f));
}

/** Průsečík přímky (p, q) s okrajem (o + d·a): vzdálenost a po okraji, nebo null (rovnoběžné). */
function hitOn(o: Vec2, d: Vec2, p: Vec2, q: Vec2): number | null {
  const e = sub(q, p);
  const den = cross(d, e);
  return Math.abs(den) < 1e-9 ? null : cross(sub(p, o), e) / den;
}

interface Opts {
  readonly treads: number;
  readonly going: number | 'fit';
  readonly walkline: StairWalkline;
  /** Připíchnuté hrany podle místního pořadí hrany k. */
  readonly pins: ReadonlyMap<number, readonly [Vec2, Vec2]>;
  readonly method: WinderMethod;
  readonly winderMin: number;
}

/** Leží stanice `s` hrany k mezi sousedními pevnými hranami (aspoň 1 mm od každé)? */
function between(fixed: ReadonlyMap<number, Edge>, k: number, station: (e: Edge) => number, s: number) {
  const keys = [...fixed.keys()];
  const before = keys.filter((i) => i < k).sort((x, y) => y - x)[0];
  const after = keys.filter((i) => i > k).sort((x, y) => x - y)[0];
  const lo = before === undefined ? -Infinity : station(fixed.get(before) as Edge);
  const hi = after === undefined ? Infinity : station(fixed.get(after) as Edge);
  return s > lo + 1 && s < hi - 1;
}

function straightFlight(f: FlightFrame, o: Opts): BuiltFlight {
  const z = f.zone;
  const [l0, r0, l1, r1] = [z.left[0], z.right[0], z.left[1], z.right[1]] as [Vec2, Vec2, Vec2, Vec2];
  const d = f.dir;
  const fr = walkFraction(o.walkline, f.width);
  const onWalk = (e: Edge) => add(e[1], mul(sub(e[0], e[1]), fr));
  const w0 = onWalk([l0, r0]);
  const station = (e: Edge) => dot(sub(onWalk(e), w0), d);
  const square = (s: number): Edge => {
    const p = add(w0, mul(d, s));
    return [add(l0, mul(d, dot(sub(p, l0), d))), add(r0, mul(d, dot(sub(p, r0), d)))];
  };
  const T = o.treads;
  const L = station([l1, r1]);
  const fixed = new Map<number, Edge>([[0, [l0, r0]]]);
  if (o.going === 'fit' && T > 0) fixed.set(T, [l1, r1]);
  const ignoredPins: number[] = [];
  for (const [k, [p, q]] of [...o.pins].sort((a, b) => a[0] - b[0])) {
    const a = hitOn(l0, d, p, q);
    const c = hitOn(r0, d, p, q);
    const e: Edge | null = a === null || c === null ? null : [add(l0, mul(d, a)), add(r0, mul(d, c))];
    if (e && k >= 0 && k <= T && between(fixed, k, station, station(e))) fixed.set(k, e);
    else ignoredPins.push(k);
  }
  const keys = [...fixed.keys()].sort((a, b) => a - b);
  const edges: Edge[] = [];
  for (let k = 0; k <= T; k++) {
    const hit = fixed.get(k);
    if (hit) edges.push(hit);
    else {
      const a = Math.max(...keys.filter((i) => i < k));
      const b = keys.find((i) => i > k);
      const sa = station(fixed.get(a) as Edge);
      const step = b === undefined ? (o.going as number) : (station(fixed.get(b) as Edge) - sa) / (b - a);
      edges.push(square(sa + (k - a) * step));
    }
  }
  const endS = station(edges[T] as Edge);
  const lastEdge = edges[T] as Edge;
  return {
    edges,
    outlines: edges.slice(1).map((e, i) => [(edges[i] as Edge)[1], e[1], e[0], (edges[i] as Edge)[0]]),
    goings: edges.slice(1).map((e, i) => station(e) - station(edges[i] as Edge)),
    left: [l0, lastEdge[0]],
    right: [r0, lastEdge[1]],
    walk: [w0, onWalk(lastEdge)],
    narrowest: null,
    rest: L - endS > 1 ? [lastEdge[1], r1, l1, lastEdge[0]] : null,
    over: Math.max(0, endS - L),
    ignoredPins,
  };
}

/** Hrany a obrysy stupňů ramene; text = zabíhavé stupně nejdou postavit. */
export function buildFlight(f: FlightFrame, o: Opts): BuiltFlight | string {
  if (f.arc && isArcFlight(f.zone)) {
    const a = buildArc(f.zone, o.walkline, o.treads, o.going);
    return { ...a, arc: a.info, ignoredPins: [...o.pins.keys()] };
  }
  if (f.straight || !f.shape) return straightFlight(f, o);
  const T = o.treads;
  const b = o.going === 'fit' ? fitChord(f.shape.walk, Math.max(1, T)) : o.going;
  const target = Math.max(o.winderMin, b / 2);
  const r = pinnedTreads(f.shape, { n: T, b, fit: o.going === 'fit', method: o.method, target }, o.pins);
  if (typeof r === 'string') return r;
  const t = r.treads;
  return {
    edges: t.edges,
    outlines: t.outlines,
    goings: r.goings,
    left: f.shape.left,
    right: f.shape.right,
    walk: t.walk,
    narrowest: t.narrowest,
    rest: null,
    over: Math.max(0, t.reach - f.length),
    ignoredPins: r.ignored,
  };
}
