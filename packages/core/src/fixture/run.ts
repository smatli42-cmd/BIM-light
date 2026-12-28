// Souvislý úsek líce stěny kolem místa předmětu: vlevo a vpravo končí rohem (jiná stěna před lícem), nebo koncem zdi.
// Stěna, která jen pokračuje rovně, úsek nekončí. Kóty na osu i dosednutí vany do rohu čtou tentýž úsek.
import { wallOutlines } from '../element-dims/walls.ts';
import { add, cross, dist, dot, mul, sub, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { wallFrame } from '../item/wall-face.ts';
import type { Model } from '../model/types.ts';
import type { FacingEdge } from '../temp-dims/types.ts';
import { wallGeometry } from '../wall/geometry.ts';
import { allWalls, findWall } from '../wall/queries.ts';
import type { FaceLine } from './face-line.ts';
import { isMain } from './main.ts';

/** Konec úseku: roh s jinou stěnou, nebo volný konec zdi. */
export interface RunEnd {
  readonly t: number;
  readonly kind: 'corner' | 'end';
  /** Stěna v rohu, u volného konce stěna, která tam končí. */
  readonly wallId: Id;
}

export interface FaceRun {
  readonly left: RunEnd;
  readonly right: RunEnd;
}

/** Tak těsně před lícem se hledají jiné stěny (mm); stěna přiložená jen k líci se tím najde taky. */
const AHEAD = 0.5;
/** Úseky líce, které na sebe navazují (mm). */
const JOIN = 1;

interface Span {
  readonly lo: number;
  readonly hi: number;
  readonly wallId: Id;
}

/** Líce ostatních stěn, které leží v téže rovině a míří do téže místnosti. */
function coplanar(m: Model, line: FaceLine): Span[] {
  const base = line.at(0);
  const flat = (p: Vec2) => Math.abs(line.depthOf(p)) < JOIN;
  return allWalls(m).flatMap((w) => {
    if (w.storeyId !== line.wall.storeyId || w.outline || w.path.kind !== 'line' || !isMain(w)) return [];
    return (['ref', 'opp'] as const).flatMap((face): Span[] => {
      if (w.id === line.wall.id && face !== line.face) return [];
      const f = wallGeometry(m, w).faces[face];
      const n = wallFrame(m, { wall: w.id, face })?.ey;
      if (!n || dot(n, base.out) < 0.9999 || !flat(f.start) || !flat(f.end)) return [];
      const [a, b] = [line.tOf(f.start), line.tOf(f.end)];
      return [{ lo: Math.min(a, b), hi: Math.max(a, b), wallId: w.id }];
    });
  });
}

/** Kam až sahá zeď za předmětem, i přes navazující stěny. */
function support(m: Model, line: FaceLine): { lo: Span; hi: Span; ids: ReadonlySet<Id> } {
  const [t0, t1] = line.ends;
  const own: Span = { lo: t0, hi: t1, wallId: line.wall.id };
  if (line.arc) return { lo: own, hi: own, ids: new Set([own.wallId]) };
  const all = coplanar(m, line);
  let [lo, hi] = [
    all.find((s) => s.wallId === own.wallId) ?? own,
    all.find((s) => s.wallId === own.wallId) ?? own,
  ];
  const ids = new Set([own.wallId]);
  for (let more = true; more;) {
    const next = all.find((s) => !ids.has(s.wallId) && s.lo <= hi.hi + JOIN && s.hi >= lo.lo - JOIN);
    more = !!next;
    if (!next) break;
    ids.add(next.wallId);
    if (next.lo < lo.lo) lo = next;
    if (next.hi > hi.hi) hi = next;
  }
  return { lo, hi, ids };
}

/** Kde hrana obrysu jiné stěny protíná přímý líc. */
function hitLine(line: FaceLine, e: FacingEdge): number[] {
  const [a, b] = [line.depthOf(e.a), line.depthOf(e.b)];
  if (a === b || (a - AHEAD) * (b - AHEAD) > 0) return [];
  // Místo přesně na líci; skoro souběžná hrana by se protáhla daleko, bere se bod před lícem.
  const k = Math.abs(a - b) > dist(e.a, e.b) * 0.05 ? a / (a - b) : (a - AHEAD) / (a - b);
  return [line.tOf(add(e.a, mul(sub(e.b, e.a), k)))];
}

/** Kde hrana obrysu jiné stěny (o milimetr delší) protíná oblouk líce. */
function hitArc(line: FaceLine, e: FacingEdge): number[] {
  const arc = line.arc;
  const l = dist(e.a, e.b);
  if (!arc || l < 1e-6) return [];
  const d = mul(sub(e.b, e.a), 1 / l);
  const q = sub(e.a, arc.center);
  const [s, far] = [-dot(q, d), Math.abs(cross(d, q))];
  if (far > arc.radius) return [];
  const h = Math.sqrt(arc.radius * arc.radius - far * far);
  return [s - h, s + h].filter((x) => x >= -1 && x <= l + 1).map((x) => line.tOf(add(e.a, mul(d, x))));
}

const stays = (m: Model, wallId: Id): boolean => {
  const w = findWall(m, wallId);
  return !!w && isMain(w);
};

interface Corner extends RunEnd {
  /** Roh uzavírá úsek zleva (líc jiné stěny se dívá doprava). */
  readonly opens: boolean;
}

function cornersOf(m: Model, line: FaceLine, s: ReturnType<typeof support>): Corner[] {
  const hit = line.arc ? hitArc : hitLine;
  return wallOutlines(m, line.wall.storeyId)
    .filter((o) => !s.ids.has(o.target.id) && stays(m, o.target.id))
    .flatMap((o) =>
      o.edges.flatMap((e) =>
        hit(line, e).map((t): Corner => {
          const opens = dot(e.n, line.at(t).right) > 0;
          return { t, kind: 'corner', wallId: o.target.id, opens };
        }),
      ),
    )
    .filter((c) => c.t > s.lo.lo - JOIN && c.t < s.hi.hi + JOIN)
    .sort((a, b) => a.t - b.t);
}

const endOf = ({ t, kind, wallId }: RunEnd): RunEnd => ({ t, kind, wallId });

function runAt(s: ReturnType<typeof support>, corners: readonly Corner[], t: number): FaceRun {
  let at = Math.min(s.hi.hi, Math.max(s.lo.lo, t));
  // Místo v těle jiné stěny patří úseku před ní.
  const near = corners.filter((c) => c.t <= at).at(-1);
  if (near && !near.opens && corners.some((c) => c.opens && c.t > near.t)) at = near.t;
  const left = corners.filter((c) => c.opens && c.t <= at + 1e-6).at(-1);
  const right = corners.find((c) => !c.opens && c.t >= at - 1e-6);
  return {
    left: left ? endOf(left) : { t: s.lo.lo, kind: 'end', wallId: s.lo.wallId },
    right: right ? endOf(right) : { t: s.hi.hi, kind: 'end', wallId: s.hi.wallId },
  };
}

/** Úsek líce, ve kterém leží místo `t`. */
export function faceRun(m: Model, line: FaceLine, t: number): FaceRun {
  const s = support(m, line);
  return runAt(s, cornersOf(m, line, s), t);
}

/** Úseky líce této stěny zleva doprava (dotaz item.wallSpots). */
export function faceRuns(m: Model, line: FaceLine): FaceRun[] {
  const s = support(m, line);
  const corners = cornersOf(m, line, s);
  const [lo, hi] = line.ends;
  const starts = [
    lo,
    ...corners.filter((c) => c.opens && c.t > lo + JOIN && c.t < hi - JOIN).map((c) => c.t),
  ];
  return starts
    .map((t) => runAt(s, corners, t + JOIN))
    .filter((r, i, all) => r.right.t - r.left.t > JOIN && all.findIndex((x) => x.left.t === r.left.t) === i);
}
