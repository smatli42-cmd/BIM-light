// Místní rám stěny v uzlu: bod na referenční čáře, směr kreslení, levá normála a vrstvy jako pásy
// offsetů. Hranice vrstvy = přímka bod + normála × offset ve směru tečny; u obloukové stěny (Z5)
// soustředná kružnice o poloměru R − s·offset (s = +1 proti směru hodin, normála míří ke středu).
// Lichoběžníková stěna (STAV-steny-tvar): hranice je přímka se sklonem k = d(offset) / d(délka), offsety
// rámu platí v jeho počátku.
import {
  add,
  arcData,
  dist,
  dot,
  endPoint,
  leftNormal,
  mul,
  nearestOnPath,
  norm,
  pathLength,
  sub,
  tangentAt,
  type Path,
  type PathEnd,
  type Vec2,
} from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { joinRank } from '../join-priority/rank.ts';
import type { Model } from '../model/types.ts';
import { wallSection } from '../wall/queries.ts';
import type { LayerWrap, Wall } from '../wall/types.ts';
import type { LayerReveal } from '../wall-type/types.ts';
import { halfPlane, type Cut } from './half-plane.ts';

export interface FrameLayer {
  readonly index: number;
  /** Offsety hranic (lo < hi), doleva od směru kreslení. */
  readonly lo: number;
  readonly hi: number;
  readonly prio: number;
  readonly core: boolean;
  readonly finish: boolean;
  /** Tepelná izolace (přetažení zateplení přes rám okna). */
  readonly insulation?: boolean;
  readonly materialId: Id;
  /** Příznak vrstvy do ostění otvoru (O1); chybí = podle funkce. */
  readonly reveal?: LayerReveal;
  /** Sklon hranic lichoběžníkové stěny (změna offsetu na mm délky ve směru kreslení); chybí = 0. */
  readonly kLo?: number;
  readonly kHi?: number;
}

/** Kružnice obloukové stěny: poloměr v offsetu o = R − s·o. */
export interface FrameArc {
  readonly c: Vec2;
  readonly R: number;
  readonly s: 1 | -1;
}

export const radiusAt = (a: FrameArc, o: number): number => a.R - a.s * o;

export interface Frame {
  readonly wall: Wall;
  /** Jen u obloukové stěny. */
  readonly arc?: FrameArc;
  readonly origin: Vec2;
  readonly tangent: Vec2;
  readonly normal: Vec2;
  readonly layers: readonly FrameLayer[];
  /** Offsety líců celé stěny (lo < hi). */
  readonly lo: number;
  readonly hi: number;
  /** Které povrchy zahnou přes volný konec (typ stěny); chybí = obě strany. */
  readonly wrapEnds?: LayerWrap;
  /** Sklony hranic lichoběžníkové stěny seřazené podle offsetu; chybí = rovnoběžné hranice. */
  readonly slopes?: readonly { readonly o: number; readonly k: number }[];
}

/** Konec stěny v uzlu: rám + směr z uzlu do těla stěny. */
export interface Arm extends Frame {
  readonly end: PathEnd;
  readonly out: Vec2;
}

/** Vrstvy stěny jako pásy offsetů v místě `u` (podíl délky; u lichoběžníkové stěny i se sklonem). */
export function frameLayers(model: Model, wall: Wall, u = 0): FrameLayer[] {
  const taper = wall.taper && !isArc(wall.path) ? wall.taper : undefined;
  const len = pathLength(wall.path) || 1;
  const a = taper ? wallSection(model, wall, undefined, 0).layers : [];
  const b = taper ? wallSection(model, wall, undefined, 1).layers : [];
  const slope = (i: number, pick: (x: number, y: number) => number): number => {
    const [p, q] = [a[i], b[i]];
    return p && q ? (pick(q.from, q.to) - pick(p.from, p.to)) / len : 0;
  };
  return wallSection(model, wall, undefined, u).layers.map((s, index) => ({
    index,
    lo: Math.min(s.from, s.to),
    hi: Math.max(s.from, s.to),
    ...(taper ? { kLo: slope(index, Math.min), kHi: slope(index, Math.max) } : {}),
    prio: joinRank(model, s.layer.materialId),
    core: s.layer.function === 'core',
    finish: s.layer.function === 'finish',
    insulation: s.layer.function === 'insulation',
    materialId: s.layer.materialId,
    ...(s.layer.reveal ? { reveal: s.layer.reveal } : {}),
  }));
}

const isArc = (p: Path): p is Extract<Path, { kind: 'arc' }> => p.kind === 'arc' && Math.abs(p.bulge) > 1e-9;

function arcOf(p: Path): FrameArc | undefined {
  if (!isArc(p)) return undefined;
  const a = arcData(p);
  return { c: a.center, R: a.radius, s: a.sweep > 0 ? 1 : -1 };
}

/** Sklony hranic seřazené podle offsetu (jen lichoběžníková stěna). */
export function slopesOf(layers: readonly FrameLayer[]) {
  if (!layers.some((l) => l.kLo !== undefined)) return undefined;
  const pts = layers.flatMap((l) => [
    { o: l.lo, k: l.kLo ?? 0 },
    { o: l.hi, k: l.kHi ?? 0 },
  ]);
  return pts.sort((p, q) => p.o - q.o);
}

function frameOf(model: Model, wall: Wall, origin: Vec2, tangent: Vec2, u = 0): Frame {
  const layers = frameLayers(model, wall, u);
  const lo = Math.min(...layers.map((l) => l.lo));
  const hi = Math.max(...layers.map((l) => l.hi));
  const arc = arcOf(wall.path);
  const slopes = slopesOf(layers);
  const wrapEnds = model.wallTypes[wall.typeId]?.wrapEnds;
  return {
    wall,
    origin,
    tangent,
    normal: leftNormal(tangent),
    layers,
    lo,
    hi,
    ...(arc ? { arc } : {}),
    ...(slopes ? { slopes } : {}),
    ...(wrapEnds ? { wrapEnds } : {}),
  };
}

/** Sklon hranice v offsetu `o` (mezi hranicemi lineárně, mimo ně podle krajní). */
export function slopeAt(f: { readonly slopes?: Frame['slopes'] | undefined }, o: number): number {
  const s = f.slopes;
  if (!s || !s.length) return 0;
  const first = s[0] as { o: number; k: number };
  if (o <= first.o) return first.k;
  for (let i = 1; i < s.length; i++) {
    const [p, q] = [s[i - 1] as { o: number; k: number }, s[i] as { o: number; k: number }];
    if (o <= q.o + 1e-9) return q.o - p.o < 1e-9 ? q.k : p.k + ((q.k - p.k) * (o - p.o)) / (q.o - p.o);
  }
  return (s[s.length - 1] as { o: number; k: number }).k;
}

/** Směr hranice v offsetu `o` (u lichoběžníkové stěny šikmý). */
export const lineDirAt = (f: Frame, o: number): Vec2 => {
  const k = slopeAt(f, o);
  return k ? norm(add(f.tangent, mul(f.normal, k))) : f.tangent;
};

/** Bod hranice v offsetu `o` posunutý o `u` mm ve směru kreslení od počátku rámu. */
export const frameAt = (f: Frame, u: number, o: number): Vec2 =>
  add(add(f.origin, mul(f.tangent, u)), mul(f.normal, o + slopeAt(f, o) * u));

/** Rám průběžné stěny (hostitel v T, kříž) poblíž bodu. */
export function frameNear(model: Model, wall: Wall, near: Vec2): Frame {
  const p = wall.path;
  if (!isArc(p) && wall.taper) {
    const hit = nearestOnPath(p, near);
    return frameOf(model, wall, hit.point, tangentAt(p, 'start'), Math.max(0, Math.min(1, hit.t)));
  }
  if (!isArc(p)) return frameOf(model, wall, p.start, tangentAt(p, 'start'));
  const hit = nearestOnPath(p, near);
  const a = arcData(p);
  const r = norm(sub(hit.point, a.center));
  const t = a.sweep > 0 ? leftNormal(r) : mul(leftNormal(r), -1);
  return frameOf(model, wall, hit.point, t);
}

export function armOf(model: Model, wall: Wall, end: PathEnd): Arm {
  const t = tangentAt(wall.path, end);
  const f = frameOf(model, wall, endPoint(wall.path, end), t, end === 'start' ? 0 : 1);
  return { ...f, end, out: end === 'start' ? t : mul(t, -1) };
}

/**
 * Povrchové vrstvy, které zahnou přes konec (volný konec, ostění otvoru): počet krajních vrstev na straně nižších
 * a vyšších offsetů. Vnější strana je u poslední vrstvy skladby. Null = nezahne nic (kolmé čelo). Strana, která
 * nezahne, se počítá k tělu – druhá ji překryje.
 */
export function wrappedSides(
  sorted: readonly FrameLayer[],
  wrap: LayerWrap = 'both',
): { low: number; high: number } | null {
  const lowAll = sorted.findIndex((l) => !l.finish);
  if (lowAll < 0) return null;
  const highAll = [...sorted].reverse().findIndex((l) => !l.finish);
  const lowIsInterior = (sorted[0]?.index ?? 0) === 0;
  const wraps = (interior: boolean) => wrap === 'both' || wrap === (interior ? 'interior' : 'exterior');
  const low = wraps(lowIsInterior) ? lowAll : 0;
  const high = wraps(!lowIsInterior) ? highAll : 0;
  return low || high ? { low, high } : null;
}

/** Hranice vrstvy jako křivka: přímka (bod + směr), nebo kružnice. */
export type Curve =
  | { readonly kind: 'line'; readonly p: Vec2; readonly d: Vec2 }
  | { readonly kind: 'circle'; readonly c: Vec2; readonly r: number };

/** Hranice v offsetu `o` rámu. */
export function curveAt(f: Frame, o: number): Curve {
  const p = add(f.origin, mul(f.normal, o));
  return f.arc
    ? { kind: 'circle', c: f.arc.c, r: radiusAt(f.arc, o) }
    : { kind: 'line', p, d: lineDirAt(f, o) };
}

/** Řez hranicí v offsetu `o`, který drží stranu ve směru `toward` (měřeno v uzlu). */
export function boundary(f: Frame, o: number, toward: Vec2): Cut {
  const p = add(f.origin, mul(f.normal, o));
  if (!f.arc) return halfPlane(p, lineDirAt(f, o), toward);
  return { c: f.arc.c, r: radiusAt(f.arc, o), inside: dot(sub(p, f.arc.c), toward) < 0 };
}

/** Offset „vlevo“ a „vpravo“ vrstvy vůči směru z uzlu do stěny. */
export const outSides = (a: Arm, l: { lo: number; hi: number }) =>
  a.end === 'start' ? { left: l.hi, right: l.lo } : { left: l.lo, right: l.hi };

/** Velikost uzlu: jak daleko za uzel smí vrstvy dojet (pokos ostrého úhlu až ~2°). */
export const reachOf = (frames: readonly Frame[]): number =>
  60 * Math.max(...frames.map((f) => f.hi - f.lo), 1) + 1000;

export const armKey = (wallId: Id, end: PathEnd): string => `${wallId}:${end}`;

export const sameNode = (a: Vec2, b: Vec2): boolean => dist(a, b) < 1;
