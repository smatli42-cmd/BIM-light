// Místo podle míry na osu (`along` příkazů item.place a item.attachToWall): stěna, od čeho se měří a kolik. Dá totéž
// místo jako myš s napsanou mírou.
import { roomAt } from '../furniture/facts.ts';
import { add, mul, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { WallSideFace } from '../item/mount-types.ts';
import type { Item } from '../item/types.ts';
import type { Model } from '../model/types.ts';
import { allRoomGeometry } from '../room/queries.ts';
import { findWall } from '../wall/queries.ts';
import { faceLine, type FaceLine } from './face-line.ts';
import { isMain } from './main.ts';
import { faceRun, faceRuns, type FaceRun } from './run.ts';
import { freeGaps, laneAt, spanOf, spotAt, type FixtureSpot, type Lane, type Turn } from './spot.ts';
import { stopOf, type AxisSide } from './stops.ts';

export interface AlongParam {
  readonly wall: Id;
  /** Roh vlevo / vpravo při pohledu na stěnu z místnosti, nebo id souseda či stěny v rohu. */
  readonly from: string;
  readonly axis: number;
  /** Na kterou stranu od souseda (chybí = kam se předmět vejde). */
  readonly side?: AxisSide;
  readonly face?: WallSideFace;
  readonly turn?: Turn;
}

export type AlongResult = { readonly spot: FixtureSpot } | { readonly why: string };

/** Místo souseda v půdorysu. */
const placeOf = (m: Model, id: Id): Vec2 | null => {
  const [it, c] = [m.items?.[id], m.cabinets?.[id]];
  return it ? it.point : c ? c.position : null;
};

/** Je před lícem místnost? */
export function roomBefore(m: Model, line: FaceLine, run: FaceRun): Id | null {
  const at = line.at((run.left.t + run.right.t) / 2);
  return roomAt(m, allRoomGeometry(m, line.wall.storeyId), add(at.point, mul(at.out, 100)));
}

/** Líc: zadaný, jinak na straně bodu nebo souseda, jinak ten s rohem u zadané stěny, jinak jediný v místnosti. */
function lineOf(m: Model, p: AlongParam, at?: Vec2): FaceLine | string {
  const wall = findWall(m, p.wall);
  if (wall && !isMain(wall))
    return 'along.wall: stěna se bourá nebo patří jiné variantě, předmět na ni nejde';
  if (p.face) return faceLine(m, p.wall, p.face) ?? NO_WALL;
  const both = (['ref', 'opp'] as const).flatMap((f) => faceLine(m, p.wall, f) ?? []);
  if (!both.length) return NO_WALL;
  const mark = at ?? placeOf(m, p.from);
  if (mark) return both.reduce((a, b) => (Math.abs(b.depthOf(mark)) < Math.abs(a.depthOf(mark)) ? b : a));
  const corner = both.filter((l) => faceRuns(m, l).some((r) => touches(r, p.from)));
  if (corner.length === 1) return corner[0] as FaceLine;
  const inRoom = both.filter((l) => faceRuns(m, l).some((r) => roomBefore(m, l, r)));
  // Bez místností v modelu: vnitřní líc má rohy na obou koncích.
  const inside = inRoom.length ? inRoom : both.filter((l) => faceRuns(m, l).some(cornered));
  return inside.length === 1
    ? (inside[0] as FaceLine)
    : 'along.face: zadej líc stěny ref nebo opp (vypíše item.wallSpots), nebo bod point v místnosti';
}

const NO_WALL = 'along.wall: stěna neexistuje, nebo nemá rovný líc (stěna z obrysu)';
const cornered = (r: FaceRun) => r.left.kind === 'corner' && r.right.kind === 'corner';
const touches = (r: FaceRun, id: string) =>
  [r.left, r.right].some((e) => e.kind === 'corner' && e.wallId === id);

/** Úsek líce: u bodu, u souseda, s rohem u zadané stěny; jinak krajní vlevo nebo vpravo. */
function runOf(m: Model, line: FaceLine, p: AlongParam, at?: Vec2): FaceRun | null {
  const mark = at ?? placeOf(m, p.from);
  if (mark) return faceRun(m, line, line.tOf(mark));
  const runs = faceRuns(m, line);
  if (p.from === 'left') return runs[0] ?? null;
  if (p.from === 'right') return runs.at(-1) ?? null;
  return runs.find((r) => touches(r, p.from)) ?? null;
}

/** Strana od souseda, kam se předmět vejde; vejde-li se na obě, tam, kde je víc místa. */
function roomier(lane: Lane, along: number, stop: { left: number; right: number }): AxisSide {
  const free = (t: number) => {
    const g = freeGaps(lane).find((x) => t - along / 2 >= x.lo - 0.01 && t + along / 2 <= x.hi + 0.01);
    return g ? g.hi - g.lo : -1;
  };
  return free(stop.right) >= free(stop.left) ? 'right' : 'left';
}

/** Osa podle míry v úseku; text = od zadaného prvku se tu měřit nedá. */
function axisOf(m: Model, it: Item, lane: Lane, p: AlongParam): number | string {
  const { left, right } = lane.run;
  if (p.from === 'left') return left.t + p.axis;
  if (p.from === 'right') return right.t - p.axis;
  if (left.kind === 'corner' && left.wallId === p.from) return left.t + p.axis;
  if (right.kind === 'corner' && right.wallId === p.from) return right.t - p.axis;
  const n = lane.near.find((x) => x.id === p.from);
  if (!n)
    return `along.from: ${p.from} u této stěny nestojí – zadej left, right nebo id souseda (vypíše item.wallSpots)`;
  // Předmět vpravo od souseda má souseda po levé ruce.
  const at = { right: stopOf(n, 'left').t + p.axis, left: stopOf(n, 'right').t - p.axis };
  return at[p.side ?? roomier(lane, spanOf(m, it, p.turn).along, at)];
}

/** Místo předmětu `it` podle míry; `at` = bod v místnosti, který vybere líc a úsek. */
export function alongSpot(m: Model, it: Item, p: AlongParam, at?: Vec2): AlongResult {
  const line = lineOf(m, p, at);
  if (typeof line === 'string') return { why: line };
  const run = runOf(m, line, p, at);
  if (!run) return { why: `along.from: ${p.from} u této stěny není (vypíše item.wallSpots)` };
  const lane = laneAt(m, it, line, (run.left.t + run.right.t) / 2, p.turn);
  const t = axisOf(m, it, lane, p);
  if (typeof t === 'string') return { why: t };
  if (t <= run.left.t || t >= run.right.t)
    return {
      why: `along.axis: osa ${p.axis} mm vychází mimo stěnu, úsek má ${Math.round(run.right.t - run.left.t)} mm`,
    };
  return { spot: spotAt(lane, t, p.turn) };
}
