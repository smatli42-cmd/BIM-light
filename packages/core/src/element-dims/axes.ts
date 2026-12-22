// Společné osy dočasných kót: natočení čitelné z výkresu a kříž os bodového prvku (vpusť, svítidlo na stropě).
import { dot, leftNormal, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { facingEdges } from '../temp-dims/edges.ts';
import { sideDirection } from '../temp-dims/gaps.ts';
import type { DimPiece, GapTarget, Obstacle } from '../temp-dims/types.ts';

/** Natočení (°) v (−45°, 45°] – vlevo / vpravo pak platí i na výkrese. */
export const readableAngle = (deg: number) => deg - 90 * Math.ceil((deg - 45) / 90);

/** Prvky vedle sebe do této odchylky (mm na každou stranu osy) stojí v jedné řadě. */
const ROW = 100;

const segment = (c: Vec2, u: Vec2, k: number) => [
  { x: c.x - u.x * k, y: c.y - u.y * k },
  { x: c.x + u.x * k, y: c.y + u.y * k },
];

/** Bodový prvek: měří se od jeho os ve dvou směrech. */
export function pointPiece(id: Id, storeyId: Id, c: Vec2, angle: number): DimPiece {
  const u = sideDirection(angle, 'right');
  const line = (d: Vec2) => ({ outline: segment(c, d, ROW), z0: 0, z1: 0 });
  return { storeyId, angle, parts: [line(u), line(leftNormal(u))], own: new Set([id]), line: true };
}

/** Osy sousedního bodového prvku ve směrech měřeného. */
export function pointObstacles(target: GapTarget, c: Vec2, angle: number): Obstacle[] {
  const u = sideDirection(angle, 'right');
  return [u, leftNormal(u)].map((d) => ({
    target,
    edges: facingEdges(segment(c, d, ROW)),
    z: null,
    near: 0,
  }));
}

/** Rovnoběžná hrana se směrem `u` (do ~0,3°). */
export const parallelTo = (u: Vec2) => (e: { a: Vec2; b: Vec2 }) => {
  const d = { x: e.b.x - e.a.x, y: e.b.y - e.a.y };
  return Math.abs(dot(d, leftNormal(u))) < 0.005 * Math.hypot(d.x, d.y);
};
