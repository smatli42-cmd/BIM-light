// Lomená čára v půdorysu: ořez na okolí domu, vynechání míst uvnitř domu a přerušení pro popis vrstevnice.
import type { Vec2 } from '../../geometry/index.ts';
import { pointInPolygon } from '../../selection/pick.ts';
import { clipLine, type HalfPlane } from '../region.ts';
import { crossings } from '../surface-cut.ts';

const at = (a: Vec2, b: Vec2, t: number): Vec2 => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

/** Obrys s obálkou, aby se daleké úsečky nepočítaly. */
export interface Hole {
  readonly ring: readonly Vec2[];
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

export function holeOf(ring: readonly Vec2[]): Hole {
  const [xs, ys] = [ring.map((p) => p.x), ring.map((p) => p.y)];
  return { ring, x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}

const meets = (h: Hole, a: Vec2, b: Vec2) =>
  Math.max(a.x, b.x) >= h.x0 &&
  Math.min(a.x, b.x) <= h.x1 &&
  Math.max(a.y, b.y) >= h.y0 &&
  Math.min(a.y, b.y) <= h.y1;

/** Části úsečky mimo obrysy jako dvojice t. */
function outsideOf(a: Vec2, b: Vec2, [t0, t1]: readonly [number, number], holes: readonly Hole[]) {
  const near = holes.filter((h) => meets(h, a, b));
  if (!near.length) return [[t0, t1]] as [number, number][];
  const ts = [t0, t1, ...near.flatMap((h) => crossings(a, b, h.ring)).filter((t) => t > t0 && t < t1)];
  ts.sort((x, y) => x - y);
  return ts.slice(1).flatMap((t, i): [number, number][] => {
    const s = ts[i] as number;
    const mid = at(a, b, (s + t) / 2);
    return t - s > 1e-9 && !near.some((h) => pointInPolygon(mid, h.ring)) ? [[s, t]] : [];
  });
}

/** Části lomené čáry uvnitř polorovin a mimo obrysy. */
export function clipPolyline(
  line: readonly Vec2[],
  planes: readonly HalfPlane[],
  holes: readonly Hole[],
): Vec2[][] {
  const out: Vec2[][] = [];
  let open: Vec2[] | null = null;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]] as [Vec2, Vec2];
    const range = clipLine(a, b, planes);
    const parts = range ? outsideOf(a, b, range, holes) : [];
    if (!parts.length) open = null;
    for (const [s, t] of parts) {
      if (!open || s > 1e-9) out.push((open = [at(a, b, s)]));
      open.push(at(a, b, t));
      if (t < 1 - 1e-9) open = null;
    }
  }
  return out;
}

export const lineLength = (l: readonly Vec2[]): number =>
  l.slice(1).reduce((s, p, i) => s + Math.hypot(p.x - (l[i] as Vec2).x, p.y - (l[i] as Vec2).y), 0);

/** Část čáry mezi vzdálenostmi `from` a `to` od začátku. */
export function subLine(l: readonly Vec2[], from: number, to: number): Vec2[] {
  const out: Vec2[] = [];
  let s = 0;
  for (let i = 1; i < l.length; i++) {
    const [a, b] = [l[i - 1], l[i]] as [Vec2, Vec2];
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    const [lo, hi] = [Math.max(from, s), Math.min(to, s + d)];
    if (d > 0 && hi > lo) {
      if (!out.length) out.push(at(a, b, (lo - s) / d));
      out.push(at(a, b, (hi - s) / d));
    }
    s += d;
  }
  return out;
}
