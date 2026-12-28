// Líc stěny jako osa zleva doprava při pohledu z místnosti: souřadnice `t` = mm po líci. Na přímé stěně je to délka
// po referenční čáře, na oblouku délka oblouku líce (ne referenční čáry), takže míra na osu je skutečná.
import { add, arcData, dist, dot, mul, pathLength, sub, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { WallSideFace } from '../item/mount-types.ts';
import { wallFrame } from '../item/wall-face.ts';
import type { Model } from '../model/types.ts';
import { findWall } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';

/** Místo na líci: bod, směr doprava a směr do místnosti. */
export interface FacePoint {
  readonly point: Vec2;
  readonly right: Vec2;
  readonly out: Vec2;
  /** Natočení předmětu zády k líci (°). */
  readonly facing: number;
}

export interface FaceLine {
  readonly wall: Wall;
  readonly face: WallSideFace;
  /** Délka líce v souřadnici t (od 0 na začátku referenční čáry, u opačného směru záporná). */
  readonly ends: readonly [number, number];
  /** Oblouk líce: střed a poloměr; `hollow` = místnost je na straně středu (vydutá stěna). */
  readonly arc: { readonly center: Vec2; readonly radius: number; readonly hollow: boolean } | null;
  readonly toT: (u: number) => number;
  readonly toU: (t: number) => number;
  /** Souřadnice t bodu v půdorysu (kolmý průmět na líc). */
  readonly tOf: (p: Vec2) => number;
  /** Vzdálenost bodu od líce do místnosti (záporná = ve stěně). */
  readonly depthOf: (p: Vec2) => number;
  readonly at: (t: number) => FacePoint;
}

export const isArcWall = (w: Pick<Wall, 'path'>): boolean =>
  w.path.kind === 'arc' && Math.abs(w.path.bulge) > 1e-9;

export function faceLine(m: Model, wallId: Id, face: WallSideFace): FaceLine | null {
  const wall = findWall(m, wallId);
  const host = { wall: wallId, face };
  const f = wall && !wall.outline ? wallFrame(m, host) : null;
  if (!wall || !f) return null;
  const mid = f.length / 2;
  // Vpravo při pohledu na stěnu: normála otočená o 90° proti směru hodin.
  const sign = dot(f.ex, { x: -f.ey.y, y: f.ey.x }) > 0 ? 1 : -1;
  const p0 = add(f.origin, mul(f.ex, mid));
  const circle = wall.path.kind === 'arc' && isArcWall(wall) ? arcData(wall.path) : null;
  const radius = circle ? dist(p0, circle.center) : 0;
  const k = circle ? (radius * Math.abs(circle.sweep)) / pathLength(wall.path) : 1;
  const hollow = !!circle && dot(f.ey, sub(circle.center, p0)) > 0;
  const toT = (u: number) => sign * u * k;
  const toU = (t: number) => (sign * t) / k;
  return {
    ...{ wall, face, toT, toU },
    ends: sign > 0 ? [0, toT(f.length)] : [toT(f.length), 0],
    arc: circle && { center: circle.center, radius, hollow },
    tOf: (p) => toT(circle ? f.along(p) : dot(sub(p, f.origin), f.ex)),
    depthOf: (p) =>
      circle ? (radius - dist(p, circle.center)) * (hollow ? 1 : -1) : dot(sub(p, f.origin), f.ey),
    at: (t) => {
      const u = toU(t);
      const g = circle ? (wallFrame(m, host, u) ?? f) : f;
      const right = { x: -g.ey.y, y: g.ey.x };
      return { point: add(g.origin, mul(g.ex, u)), right, out: g.ey, facing: g.facing };
    },
  };
}

/**
 * O kolik musí předmět s rovnými zády šířky `width` od vyduté stěny odstoupit, aby rohy zad nebyly ve zdi; přímá a
 * vypuklá stěna 0.
 */
export function hollowGap(line: Pick<FaceLine, 'arc'> | null, width: number): number {
  const a = line?.arc;
  if (!a?.hollow) return 0;
  const half = Math.min(width / 2, a.radius);
  return a.radius - Math.sqrt(a.radius * a.radius - half * half);
}
