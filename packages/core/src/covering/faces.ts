// Líce stěn v místnosti (prvky stavby 9, základ 14): hrany obrysu místnosti (místnost vlevo) se přiřadí
// stěně, do které míří (bod 1 mm za hranou), a straně (líc ref / opp, nebo čelo volného konce). Po sobě
// jdoucí hrany téže stěny a strany tvoří úsek líce. Úsek se rozvine do roviny: u = délka po líci zleva
// doprava při pohledu z místnosti, v = výška (oblouk po délce, základ 23).
import {
  angleOf,
  arcData,
  cross,
  dist,
  dot,
  leftNormal,
  norm,
  pathLength,
  sub,
  type Path,
  type Vec2,
} from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { lengthAt, stationAt } from '../opening/along.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { wallGeometry } from '../wall/geometry.ts';
import { wallSection } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';
import { fillerAt } from './filled.ts';
import { verticalPlane, v3, type SurfaceFrame } from './frame.ts';
import type { FaceSide } from './types.ts';

export interface FaceRun {
  readonly wallId: Id;
  readonly side: FaceSide;
  /** Body hranice místnosti po líci (ve směru obrysu, místnost vlevo). */
  readonly points: readonly Vec2[];
  /** Délka úseku po líci (mm) = rozsah u. */
  readonly length: number;
  /** Rámec s v = 0 v úrovni ±0,000 (výšku podlahy přičte volající). */
  readonly frame: SurfaceFrame;
  /** Líc stěny nad podlahou uvnitř místnosti (bok vikýře, stěna pod stropem). */
  readonly hanging?: true;
  /** Líc stěny v otvoru jiné stěny: o kolik mm je hlouběji než líc stěny s otvorem (filled.ts). */
  readonly recess?: number;
  /** u půdorysného bodu na líci. */
  uOf(p: Vec2): number;
  /** Půdorysný bod líce v délce u a směr růstu u v něm. */
  at(u: number): { point: Vec2; dir: Vec2 };
}

/** Jak daleko od hrany může ležet referenční čára stěny za ní (mm). */
const NEAR = 1000;

const isArc = (p: Path) => p.kind === 'arc' && Math.abs(p.bulge) > 1e-9;

interface Hit {
  readonly wallId: Id;
  readonly side: FaceSide;
  /** Jak daleko je hrana od líce (menší = lepší shoda). */
  readonly score: number;
  /** Líc stěny v otvoru jiné stěny je o tolik hlouběji (filled.ts). */
  readonly recess?: number;
}

/** Stěna a strana, na kterou míří hrana a→b (místnost vlevo). */
function classify(model: Model, walls: readonly Wall[], a: Vec2, b: Vec2): Hit | null {
  const d = norm(sub(b, a));
  const n = leftNormal(d);
  const probe = { x: (a.x + b.x) / 2 - n.x, y: (a.y + b.y) / 2 - n.y };
  let best: Hit | null = null;
  for (const w of walls) {
    if (!wallGeometry(model, w, Number.NEGATIVE_INFINITY).outlines.some((o) => pointInPolygon(probe, o)))
      continue;
    const s = lengthAt(w.path, probe);
    const st = stationAt(w.path, s);
    const o = dot(sub(probe, st.point), st.normal) + dot(n, st.normal);
    const parallel = Math.abs(cross(d, st.tangent)) < 0.5;
    const f = wallSection(model, w, undefined, s / (pathLength(w.path) || 1)).faces;
    const hit: Hit = parallel
      ? Math.abs(o - f.ref) <= Math.abs(o - f.opp)
        ? { wallId: w.id, side: 'ref', score: Math.abs(o - f.ref) }
        : { wallId: w.id, side: 'opp', score: Math.abs(o - f.opp) }
      : { wallId: w.id, side: s < pathLength(w.path) / 2 ? 'start' : 'end', score: 1e6 };
    if (!best || hit.score < best.score) best = hit;
  }
  const edge = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const holed = best && best.score < 1e6 ? walls.find((w) => w.id === best?.wallId) : undefined;
  const filler = holed ? fillerAt(model, walls, holed, edge, n) : null;
  return filler ? { ...filler, score: 0 } : best;
}

/** Body líce posunuté o `recess` mm od místnosti (místnost vlevo). */
function moved(points: readonly Vec2[], recess = 0): readonly Vec2[] {
  if (recess < 0.5) return points;
  const n = leftNormal(norm(sub(points[points.length - 1] as Vec2, points[0] as Vec2)));
  return points.map((p) => ({ x: p.x - n.x * recess, y: p.y - n.y * recess }));
}

function straightRun(wallId: Id, side: FaceSide, points: readonly Vec2[]): FaceRun {
  const first = points[0] as Vec2;
  const last = points[points.length - 1] as Vec2;
  const dir = norm(sub(first, last));
  const length = dist(first, last);
  const uOf = (p: Vec2) => dot(sub(p, last), dir);
  return {
    wallId,
    side,
    points,
    length,
    frame: verticalPlane(last, dir, 0),
    uOf,
    at: (u) => ({ point: { x: last.x + dir.x * u, y: last.y + dir.y * u }, dir }),
  };
}

function arcRun(wall: Wall, side: FaceSide, points: readonly Vec2[]): FaceRun {
  const c = arcData(wall.path as Extract<Path, { kind: 'arc' }>).center;
  const last = points[points.length - 1] as Vec2;
  const radius = dist(last, c);
  const angle0 = angleOf(sub(last, c));
  const prev = points[points.length - 2] as Vec2;
  const dir: 1 | -1 = cross(sub(last, c), sub(prev, c)) >= 0 ? 1 : -1;
  const delta = (p: Vec2) => {
    const r = (((dir * (angleOf(sub(p, c)) - angle0)) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    return r > 2 * Math.PI - 1e-3 ? r - 2 * Math.PI : r;
  };
  let sweep = 0;
  for (let i = points.length - 1; i > 0; i--) {
    const a = angleOf(sub(points[i] as Vec2, c));
    const b = angleOf(sub(points[i - 1] as Vec2, c));
    sweep += (((dir * (b - a)) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  }
  const at = (u: number) => {
    const a = angle0 + (dir * u) / radius;
    return {
      point: { x: c.x + radius * Math.cos(a), y: c.y + radius * Math.sin(a) },
      dir: { x: -dir * Math.sin(a), y: dir * Math.cos(a) },
    };
  };
  return {
    wallId: wall.id,
    side,
    points,
    length: sweep * radius,
    frame: {
      kind: 'cylinder',
      center: v3(c.x, c.y, 0),
      radius,
      angle0,
      dir,
      facing: dir > 0 ? 'outward' : 'inward',
    },
    uOf: (p) => delta(p) * radius,
    at,
  };
}

/**
 * Hrana, za kterou v jedné přímce navazují dvě stěny (příčka pod podhledem a její pokračování pod šikminou),
 * se rozdělí na jejich styku – každý kus líce má svou výšku, otvory i úpravu. Jinak zůstane celá.
 */
function splitEdge(model: Model, walls: readonly Wall[], a: Vec2, b: Vec2): Vec2[] {
  const len = dist(a, b);
  const d = norm(sub(b, a));
  const cuts = walls
    .filter((w) => !isArc(w.path) && Math.abs(cross(d, norm(sub(w.path.end, w.path.start)))) < 1e-3)
    .flatMap((w) => [w.path.start, w.path.end])
    .filter((p) => Math.abs(cross(d, sub(p, a))) < NEAR)
    .map((p) => dot(d, sub(p, a)))
    .filter((t) => t > 1 && t < len - 1)
    .sort((x, y) => x - y);
  if (!cuts.length) return [a];
  const at = (t: number) => ({ x: a.x + d.x * t, y: a.y + d.y * t });
  const ends = [0, ...cuts, len];
  const wallOf = (i: number) => {
    const [t0, t1] = [ends[i] as number, ends[i + 1] as number];
    return t1 - t0 < 1 ? undefined : classify(model, walls, at(t0), at(t1))?.wallId;
  };
  const out = [a];
  let last = wallOf(0);
  for (let i = 1; i < ends.length - 1; i++) {
    const id = wallOf(i);
    if (id && last && id !== last) out.push(at(ends[i] as number));
    last = id ?? last;
  }
  return out;
}

/** Rozdělí smyčku (místnost vlevo) na úseky líců stěn. */
export function loopRuns(model: Model, walls: readonly Wall[], ring: readonly Vec2[]): FaceRun[] {
  const loop = ring.flatMap((a, i) => splitEdge(model, walls, a, ring[(i + 1) % ring.length] as Vec2));
  const n = loop.length;
  const hits = loop.map((a, i) => classify(model, walls, a, loop[(i + 1) % n] as Vec2));
  const key = (i: number) => {
    const h = hits[(i + n) % n];
    return h ? `${h.wallId}:${h.side}` : '';
  };
  // Začít na hraně, kde začíná nový úsek (jinak by se první úsek rozdělil na dva).
  let start = 0;
  while (start < n && key(start) === key(start - 1)) start++;
  if (start === n) start = 0;
  const runs: { hit: Hit; points: Vec2[] }[] = [];
  for (let k = 0; k < n; k++) {
    const i = (start + k) % n;
    const hit = hits[i];
    const a = loop[i] as Vec2;
    const b = loop[(i + 1) % n] as Vec2;
    const cur = runs[runs.length - 1];
    if (hit && cur && k > 0 && key(i) === key(i - 1)) cur.points.push(b);
    else if (hit) runs.push({ hit, points: [a, b] });
  }
  const byId = new Map(walls.map((w) => [w.id, w]));
  return runs.map(({ hit, points }) => {
    const w = byId.get(hit.wallId) as Wall;
    const curved = isArc(w.path) && (hit.side === 'ref' || hit.side === 'opp') && points.length > 2;
    return curved
      ? arcRun(w, hit.side, points)
      : {
          ...straightRun(hit.wallId, hit.side, moved(points, hit.recess)),
          ...(hit.recess !== undefined && { recess: hit.recess }),
        };
  });
}
