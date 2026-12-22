// Dočasné kóty trámu a sloupku v půdorysu (standard ručního kreslení 2.6; STAV-interier, Dočasné kóty trámu,
// sloupku a schodiště): měří se od osy průřezu k ose rovnoběžného trámu nebo k líci stěny – krokve, vaznice
// a sloupky se v půdorysu krovu kótují osově (Revit: nosník a sloup podle osy).
import { beamFrame, beamAxis, beamSlope } from '../beam/geometry.ts';
import { beamOutline } from '../beam/pick.ts';
import { allBeams } from '../beam/queries.ts';
import type { Beam } from '../beam/types.ts';
import { cross, dot, leftNormal, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { modelMemo } from '../memo/model-memo.ts';
import type { Model } from '../model/types.ts';
import { facingEdges } from '../temp-dims/edges.ts';
import { pieceGaps, sideDirection } from '../temp-dims/gaps.ts';
import type { DimPiece, Obstacle, PieceGap } from '../temp-dims/types.ts';
import { wallFaces, wallOutlines } from './walls.ts';

/** Od tohoto sklonu (°) je trám v půdorysu sloupek: měří se ve dvou směrech. */
export const POST_SLOPE = 85;
/** Rovnoběžné do ~0,3°. */
const PARALLEL = 0.005;
/** Trámy boky u sebe (kleština, příložka) do této mezery (mm) nejsou sousedé. */
const BESIDE = 5;

/** Trám v půdorysu: směr osy (sloupek: osa x průřezu), střed obrysu a poloviční rozměry po ose a napříč. */
interface BeamLine {
  readonly id: Id;
  readonly post: boolean;
  readonly u: Vec2;
  readonly c: Vec2;
  readonly along: number;
  readonly half: number;
}

const deg = (v: Vec2) => (Math.atan2(v.y, v.x) * 180) / Math.PI;
const point = (c: Vec2, u: Vec2, k: number): Vec2 => ({ x: c.x + u.x * k, y: c.y + u.y * k });

/** Osa x průřezu sloupku v (−45°, 45°] – vlevo / vpravo pak platí i na výkrese. */
function postAxis(m: Model, b: Beam): Vec2 {
  const ax = beamAxis(m, b);
  const a = deg(beamFrame(ax.a, ax.b, b.rotation).left);
  const turned = a - 90 * Math.ceil((a - 45) / 90);
  return sideDirection(turned, 'right');
}

function extent(points: readonly Vec2[], d: Vec2): [number, number] {
  const ds = points.map((p) => dot(p, d));
  return [Math.min(...ds), Math.max(...ds)];
}

export function beamLine(m: Model, b: Beam): BeamLine | null {
  const post = beamSlope(b) > POST_SLOPE;
  const run = { x: b.end.x - b.start.x, y: b.end.y - b.start.y };
  const len = Math.hypot(run.x, run.y);
  const u = post ? postAxis(m, b) : { x: run.x / len, y: run.y / len };
  const hull = beamOutline(m, b);
  if (hull.length < 3) return null;
  const n = leftNormal(u);
  const [t0, t1] = extent(hull, u);
  const [s0, s1] = extent(hull, n);
  const c = point(point({ x: 0, y: 0 }, u, (t0 + t1) / 2), n, (s0 + s1) / 2);
  return { id: b.id, post, u, c, along: (t1 - t0) / 2, half: (s1 - s0) / 2 };
}

/** Trámy a sloupky podlaží v půdorysu (hlavní model) – pro jeden stav modelu jednou. */
const storeyLines = modelMemo(
  (storeyId: Id) => storeyId,
  (m, storeyId: Id): BeamLine[] =>
    allBeams(m)
      .filter((b) => b.storeyId === storeyId && b.variant.kind === 'main')
      .flatMap((b) => beamLine(m, b) ?? []),
);

const segment = (c: Vec2, u: Vec2, k: number) => [point(c, u, -k), point(c, u, k)];

export function beamPiece(m: Model, b: Beam): DimPiece | null {
  const l = beamLine(m, b);
  if (!l) return null;
  const line = (u: Vec2, k: number) => ({ outline: segment(l.c, u, k), z0: 0, z1: 0 });
  // Trám: vlevo / vpravo při pohledu od začátku osy ke konci; podél osy se neměří.
  return {
    storeyId: b.storeyId,
    angle: l.post ? deg(l.u) : deg(l.u) - 90,
    parts: l.post ? [line(l.u, l.along), line(leftNormal(l.u), l.half)] : [line(l.u, l.along)],
    own: new Set([b.id]),
    line: true,
  };
}

const beside = (o: BeamLine, edges: Obstacle['edges'], halves: number): Obstacle => ({
  target: { kind: 'beam', id: o.id },
  edges,
  z: null,
  near: halves + BESIDE,
});

/** Sousední sloupek v osách měřeného: jeho dvě osy na šířku průřezu. */
function postObstacles(me: BeamLine, o: BeamLine): Obstacle[] {
  const half = (d: Vec2) => Math.abs(dot(o.u, d)) * o.along + Math.abs(dot(leftNormal(o.u), d)) * o.half;
  const v = leftNormal(me.u);
  return [
    beside(o, facingEdges(segment(o.c, v, half(v))), me.along + half(me.u)),
    beside(o, facingEdges(segment(o.c, me.u, half(me.u))), me.half + half(v)),
  ];
}

const parallelTo = (u: Vec2) => (e: { a: Vec2; b: Vec2 }) => {
  const d = { x: e.b.x - e.a.x, y: e.b.y - e.a.y };
  return Math.abs(cross(d, u)) < PARALLEL * Math.hypot(d.x, d.y);
};

/** Odstupy trámu; `around` = model okolí (při tažení se hýbe jen trám). */
export function beamGaps(m: Model, b: Beam, around: Model): PieceGap[] {
  const [p, me] = [beamPiece(m, b), beamLine(m, b)];
  if (!p || !me) return [];
  const others = storeyLines(around, b.storeyId).filter((o) => o.id !== b.id);
  if (me.post) {
    const posts = others.filter((o) => o.post).flatMap((o) => postObstacles(me, o));
    return pieceGaps(p, [...wallOutlines(around, b.storeyId), ...posts]);
  }
  const walls = wallFaces(around, b.storeyId);
  const isParallel = parallelTo(me.u);
  const beams = others
    .filter((o) => !o.post && Math.abs(cross(o.u, me.u)) < PARALLEL)
    .map((o) => beside(o, facingEdges(segment(o.c, o.u, o.along)), me.half + o.half));
  const main = pieceGaps(p, [...walls.map((w) => ({ ...w, edges: w.edges.filter(isParallel) })), ...beams]);
  // Šikmý trám bez rovnoběžného souseda: kolmo od osy k nejbližšímu místu stěny.
  const sides = new Set(main.map((g) => g.side));
  return [...main, ...pieceGaps(p, walls).filter((g) => !sides.has(g.side))];
}
