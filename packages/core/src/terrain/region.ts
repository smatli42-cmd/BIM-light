// Vypuklá oblast v půdorysu, ze které se terén ve 3D kreslí: rozsah dat, okolí domu, ořezový kvádr a svislý řez.
import { vec, type Vec2 } from '../geometry/index.ts';

/** Polorovina: zůstane strana, kde (p − at) · n ≥ 0. */
export interface HalfPlane {
  readonly at: Vec2;
  readonly n: Vec2;
}

const side = (h: HalfPlane, p: Vec2) => (p.x - h.at.x) * h.n.x + (p.y - h.at.y) * h.n.y;

const between = (a: Vec2, b: Vec2, t: number) => vec(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);

/** Vypuklý obrys oříznutý polorovinou. */
export function clipConvex(ring: readonly Vec2[], h: HalfPlane): Vec2[] {
  const out: Vec2[] = [];
  ring.forEach((a, k) => {
    const b = ring[(k + 1) % ring.length] as Vec2;
    const [da, db] = [side(h, a), side(h, b)];
    if (da >= 0) out.push(a);
    if (da >= 0 !== db >= 0) out.push(between(a, b, da / (da - db)));
  });
  return out.length >= 3 ? out : [];
}

/** Poloroviny stran obrysu proti směru hodin. */
export const edgesOf = (ring: readonly Vec2[]): HalfPlane[] =>
  ring.flatMap((a, k) => {
    const b = ring[(k + 1) % ring.length] as Vec2;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    return len < 1e-6 ? [] : [{ at: a, n: vec(-(b.y - a.y) / len, (b.x - a.x) / len) }];
  });

/** Obdélník jako čtyři poloroviny. */
export const boxPlanes = (b: { x0: number; y0: number; x1: number; y1: number }): HalfPlane[] => [
  { at: vec(b.x0, b.y0), n: vec(1, 0) },
  { at: vec(b.x0, b.y0), n: vec(0, 1) },
  { at: vec(b.x1, b.y1), n: vec(-1, 0) },
  { at: vec(b.x1, b.y1), n: vec(0, -1) },
];

export const contains = (planes: readonly HalfPlane[], p: Vec2) => planes.every((h) => side(h, p) >= -1e-6);

/** Část úsečky a–b uvnitř polorovin jako [t0, t1]; mimo null. */
export function clipLine(a: Vec2, b: Vec2, planes: readonly HalfPlane[]): [number, number] | null {
  let [t0, t1] = [0, 1];
  for (const h of planes) {
    const [da, db] = [side(h, a), side(h, b)];
    if (da < 0 && db < 0) return null;
    if (da >= 0 && db >= 0) continue;
    const t = da / (da - db);
    if (da < 0) t0 = Math.max(t0, t);
    else t1 = Math.min(t1, t);
  }
  return t1 - t0 > 1e-9 ? [t0, t1] : null;
}
