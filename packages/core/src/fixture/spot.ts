// Místo předmětu u stěny: nejbližší líc na straně myši, osa v mezích volného úseku, dorazy míry a poloha kusu. Jeden
// výpočet pro myš, příkaz i dotaz AI (základy 6, 15).
import { add, dist, mul, sub, dot, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { itemShape } from '../item/frame.ts';
import type { WallSideFace } from '../item/mount-types.ts';
import type { Item } from '../item/types.ts';
import type { Model } from '../model/types.ts';
import { allWalls, findWall } from '../wall/queries.ts';
import { faceLine, hollowGap, type FaceLine } from './face-line.ts';
import { isWallTap } from './kind.ts';
import { isMain } from './main.ts';
import { bodyHeights, neighbours, type Band, type Neighbour } from './neighbours.ts';
import { faceRun, type FaceRun } from './run.ts';
import { axisStops, type AxisStops } from './stops.ts';

/** Jak daleko od líce se předmět při vkládání ke stěně přitáhne (mm); dál stojí volně. */
export const FIXTURE_REACH = 1000;
/** Jak daleko za zády smí být stěna, aby šel starší volný kus uchytit (mm). */
export const ATTACH_REACH = 300;

/** Pootočení předmětu na místě: 0 = zády ke stěně, dál po 90° (Mezerník). */
export type Turn = 0 | 90 | 180 | 270;

export interface WallHit {
  readonly line: FaceLine;
  /** Místo na líci a vzdálenost bodu od něj. */
  readonly t: number;
  readonly gap: number;
}

/** Vzdálenost bodu od líce z jeho strany; null = bod je za stěnou. */
function hitOf(m: Model, wallId: Id, face: WallSideFace, p: Vec2): WallHit | null {
  const line = faceLine(m, wallId, face);
  if (!line) return null;
  const t = Math.min(line.ends[1], Math.max(line.ends[0], line.tOf(p)));
  const at = line.at(t);
  const d = sub(p, at.point);
  // Bod ve zdi patří bližšímu líci, bod za zdí tomu druhému.
  if (dot(d, at.out) < -0.01 && !insideWall(m, wallId, line, p)) return null;
  return { line, t, gap: dist(p, at.point) };
}

function insideWall(m: Model, wallId: Id, line: FaceLine, p: Vec2): boolean {
  const back = faceLine(m, wallId, line.face === 'ref' ? 'opp' : 'ref');
  return !!back && line.depthOf(p) <= 0 && back.depthOf(p) <= 0;
}

/** Nejbližší líc stěny podlaží k bodu do vzdálenosti `reach`; `fits` = jen líce, které se hodí. */
export function nearestWall(
  m: Model,
  storeyId: Id,
  p: Vec2,
  reach = FIXTURE_REACH,
  fits: (h: WallHit) => boolean = () => true,
): WallHit | null {
  let best: WallHit | null = null;
  for (const w of allWalls(m)) {
    if (w.storeyId !== storeyId || w.outline || !isMain(w)) continue;
    for (const face of ['ref', 'opp'] as const) {
      const h = hitOf(m, w.id, face, p);
      if (h && h.gap <= reach && (!best || h.gap < best.gap - 1e-6) && fits(h)) best = h;
    }
  }
  return best;
}

/** Míry předmětu podél líce a od něj při pootočení. */
export function spanOf(m: Model, it: Item, turn: Turn = 0): { along: number; away: number; height: number } {
  const s = itemShape(m, it);
  const [w, d] = [s?.width ?? 0, s?.depth ?? 0];
  const flat = turn === 90 || turn === 270;
  return { along: flat ? d : w, away: flat ? w : d, height: s?.height ?? 0 };
}

/** Pás u líce, který předmět zabere. */
function bandOf(m: Model, it: Item, line: FaceLine, turn: Turn): Band {
  const { away, height } = spanOf(m, it, turn);
  const base = { storeyId: line.wall.storeyId, depth: away };
  const z0 = (m.storeys[line.wall.storeyId]?.elevation ?? 0) + it.elevation;
  if (!isWallTap(m, it)) return { ...base, z0, z1: z0 + height };
  const own = bodyHeights(m, { ...it, storeyId: line.wall.storeyId });
  return { ...base, ...own, tap: true };
}

export interface Lane {
  readonly line: FaceLine;
  readonly run: FaceRun;
  readonly near: readonly Neighbour[];
}

/** Úsek líce kolem místa `t` se sousedy předmětu. */
export function laneAt(m: Model, it: Item, line: FaceLine, t: number, turn: Turn = 0): Lane {
  const run = faceRun(m, line, t);
  const near = neighbours(m, line, bandOf(m, it, line, turn), new Set([it.id])).filter(
    (n) => n.hi > run.left.t && n.lo < run.right.t,
  );
  return { line, run, near };
}

/** Volné mezery úseku mezi sousedy. */
export function freeGaps({ run, near }: Pick<Lane, 'run' | 'near'>): { lo: number; hi: number }[] {
  const out: { lo: number; hi: number }[] = [];
  let lo = run.left.t;
  for (const n of near) {
    if (n.lo > lo + 1) out.push({ lo, hi: n.lo });
    lo = Math.max(lo, n.hi);
  }
  if (run.right.t > lo + 1) out.push({ lo, hi: run.right.t });
  return out;
}

const within = (t: number, g: { lo: number; hi: number }, half: number) =>
  Math.min(g.hi - half, Math.max(g.lo + half, t));

/**
 * Osa u místa myši: předmět se vejde mezi sousedy, mezi kterými myš je, jinak aspoň mezi zdi; do užšího úseku se
 * postaví doprostřed a kontrola to ohlásí.
 */
export function axisAt(lane: Lane, along: number, t: number): number {
  const half = along / 2;
  const gap = freeGaps(lane).find((g) => t >= g.lo && t <= g.hi && g.hi - g.lo >= along - 0.01);
  if (gap) return within(t, gap, half);
  const all = { lo: lane.run.left.t, hi: lane.run.right.t };
  return all.hi - all.lo >= along - 0.01 ? within(t, all, half) : (all.lo + all.hi) / 2;
}

/** Bod, natočení a podlaží předmětu s osou v `t` zády (nebo pootočeného) k líci. */
export function poseOnLine(
  m: Model,
  it: Item,
  line: FaceLine,
  t: number,
  turn: Turn = 0,
): { storeyId: Id; point: Vec2; rotation: number } {
  const { along, away } = spanOf(m, it, turn);
  const depth = itemShape(m, it)?.depth ?? 0;
  const at = line.at(t);
  const rotation = (at.facing + turn) % 360;
  const a = (turn * Math.PI) / 180;
  // Čelo předmětu: směr do místnosti pootočený proti směru hodin.
  const front = add(mul(at.out, Math.round(Math.cos(a))), mul(at.right, Math.round(Math.sin(a))));
  const centre = add(at.point, mul(at.out, hollowGap(line, along) + away / 2));
  return { storeyId: line.wall.storeyId, point: sub(centre, mul(front, depth / 2)), rotation };
}

export interface FixtureSpot extends Lane {
  readonly t: number;
  readonly turn: Turn;
  readonly stops: AxisStops;
}

export const spotAt = (lane: Lane, t: number, turn: Turn = 0): FixtureSpot => ({
  ...lane,
  ...{ t, turn, stops: axisStops(lane.run, lane.near, t) },
});

/** Místo předmětu uchyceného na stěnu; null = na stěně není. */
export function spotOfItem(m: Model, it: Item, around: Model = m): FixtureSpot | null {
  const h = it.mount?.kind === 'face' ? it.mount.host : undefined;
  if (!h || !('wall' in h) || !findWall(around, h.wall)) return null;
  const line = faceLine(around, h.wall, h.face);
  if (!line) return null;
  const t = line.tOf(it.point);
  // Tvar kusu je z modelu `m`, okolí z `around` (při tažení se hýbe jen kus).
  const own = {
    ...around,
    items: { ...around.items, [it.id]: it },
    itemTypes: m.itemTypes,
    itemTemplates: m.itemTemplates,
  };
  return spotAt(laneAt(own, it, line, t), t);
}
