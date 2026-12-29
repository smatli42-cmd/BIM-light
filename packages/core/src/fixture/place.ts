// Předmět na místě u stěny jako kus modelu: zády k líci = uchycený na stěnu, pootočený Mezerníkem = volně, dokud za
// zády nemá jinou stěnu (roh). Výška spodku je míra kusu.
import type { FaceMount } from '../item/mount-types.ts';
import type { Item } from '../item/types.ts';
import { wallFrame } from '../item/wall-face.ts';
import type { Model } from '../model/types.ts';
import { findWall } from '../wall/queries.ts';
import type { FaceLine } from './face-line.ts';
import { keepsCorner, isCornerItem } from './kind.ts';
import { faceRun } from './run.ts';
import { nearestWall, poseOnLine, spanOf, type FixtureSpot } from './spot.ts';

/** Uložení na líci: střed kusu po stěně a výška středu nad podlahou. */
export function wallMount(m: Model, it: Item, line: FaceLine, t: number): FaceMount {
  const host = { wall: line.wall.id, face: line.face };
  const floor = m.storeys[line.wall.storeyId]?.elevation ?? 0;
  const z0 = wallFrame(m, host)?.z0 ?? floor;
  const v = it.elevation + floor - z0 + spanOf(m, it).height / 2;
  return { kind: 'face', host, side: 'front', u: line.toU(t), v, angle: 0 };
}

/** Dotýká se zády líce (mm)? */
const TOUCH = 1;

/** Tak blízko rohu ještě sprcha stojí v něm (mm). */
const IN_CORNER = 50;

/** Roh, ve kterém kus na líci stojí; null = mimo roh nebo ve výklenku s oběma. Bok předstěny roh místnosti není. */
export function cornerOf(m: Model, it: Item, line: FaceLine, t: number): 'left' | 'right' | null {
  const { left, right } = faceRun(m, line, t);
  const half = spanOf(m, it).along / 2;
  const at = (e: typeof left) =>
    e.kind === 'corner' && Math.abs(e.t - t) <= half + IN_CORNER && !findWall(m, e.wallId)?.front;
  if (at(left) === at(right)) return null;
  return at(left) ? 'left' : 'right';
}

/** Sprcha a rohová vana mají roh vlevo vzadu: v pravém rohu místnosti jsou zrcadlené, v levém ne. */
export function cornered(m: Model, it: Item, line: FaceLine, t: number): Item {
  const corner = isCornerItem(m, it) ? cornerOf(m, it, line, t) : null;
  const mirrored = corner ? corner === 'right' : it.mirrored;
  return mirrored === it.mirrored ? it : { ...it, mirrored };
}

/**
 * Osa po změně druhu nebo šířky: vana, sprcha a pračka, která krajem dosedala na roh, u něj zůstane. Ve výklenku na míru (oba rohy)
 * a mimo roh se osa nehne.
 */
export function cornerAxis(before: Model, was: Item, m: Model, now: Item, line: FaceLine, t: number): number {
  if (!keepsCorner(before, was) || !keepsCorner(m, now)) return t;
  const [half, next] = [spanOf(before, was).along / 2, spanOf(m, now).along / 2];
  const { left, right } = faceRun(m, line, t);
  const flush = [left, right].filter(
    (e) => e.kind === 'corner' && Math.abs(Math.abs(e.t - t) - half) < TOUCH,
  );
  const [end, both] = flush;
  return end && !both ? end.t + Math.sign(t - end.t) * next : t;
}

export function fixtureAt(m: Model, item: Item, s: Pick<FixtureSpot, 'line' | 't' | 'turn'>): Item {
  const { mount: _mount, laid: _laid, ...bare } = item;
  const it: Item = { ...bare, ...poseOnLine(m, item, s.line, s.t, s.turn) };
  if (s.turn === 0) return { ...cornered(m, it, s.line, s.t), mount: wallMount(m, it, s.line, s.t) };
  const back = nearestWall(
    m,
    it.storeyId,
    it.point,
    TOUCH,
    (h) => Math.abs(h.line.at(h.t).facing - it.rotation) < 0.01,
  );
  if (!back) return it;
  const t = back.line.tOf(it.point);
  return { ...cornered(m, it, back.line, t), mount: wallMount(m, it, back.line, t) };
}
