// Obal položky listu (mm papíru) pro oblasti a dotazy.
import { segOf } from '../geometry/bulge-path.ts';
import type { Vec2 } from '../geometry/vec.ts';
import type { RefItem, RefRect } from './types.ts';

/** Obal bodů. */
export function boxOf(pts: readonly Vec2[]): RefRect {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const p of pts) {
    x0 = Math.min(x0, p.x);
    y0 = Math.min(y0, p.y);
    x1 = Math.max(x1, p.x);
    y1 = Math.max(y1, p.y);
  }
  return { x0, y0, x1, y1 };
}

/** Body oblouku (konce a body po 15°) – stačí pro obal. */
function arcPoints(c: Vec2, r: number, a: Vec2, sweepRad: number): Vec2[] {
  const a0 = Math.atan2(a.y - c.y, a.x - c.x);
  const n = Math.max(2, Math.ceil(Math.abs(sweepRad) / (Math.PI / 12)));
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = a0 + (sweepRad * i) / n;
    return { x: c.x + r * Math.cos(t), y: c.y + r * Math.sin(t) };
  });
}

/** Rohy textu (počátek účaří, délka × výška, natočení). */
function textPoints(at: Vec2, w: number, h: number, angleDeg: number): Vec2[] {
  const t = (angleDeg * Math.PI) / 180;
  const u = { x: Math.cos(t), y: Math.sin(t) };
  const v = { x: -u.y, y: u.x };
  return [
    at,
    { x: at.x + u.x * w, y: at.y + u.y * w },
    { x: at.x + v.x * h, y: at.y + v.y * h },
    { x: at.x + u.x * w + v.x * h, y: at.y + u.y * w + v.y * h },
  ];
}

function polyPoints(points: readonly Vec2[], bulges: readonly number[]): Vec2[] {
  const out: Vec2[] = [...points];
  bulges.forEach((k, i) => {
    if (k === 0) return;
    const s = segOf(points[i] as Vec2, points[(i + 1) % points.length] as Vec2, k);
    if (s.arc) out.push(...arcPoints(s.arc.center, s.arc.radius, s.a, s.arc.sweep));
  });
  return out;
}

/** Obal položky. */
export function itemBox(it: RefItem): RefRect {
  switch (it.kind) {
    case 'line':
      return boxOf([it.a, it.b]);
    case 'arc':
      return boxOf(arcPoints(it.c, it.r, it.a, (it.sweep * Math.PI) / 180));
    case 'circle':
      return { x0: it.c.x - it.r, y0: it.c.y - it.r, x1: it.c.x + it.r, y1: it.c.y + it.r };
    case 'polyline':
      return boxOf(polyPoints(it.points, it.bulges));
    case 'curve':
      return boxOf([it.a, it.c1, it.c2, it.b]);
    case 'fill':
      return boxOf(it.points);
    case 'text':
      return boxOf(textPoints(it.at, it.textWidth, it.height, it.angle));
  }
}

export const rectCenter = (r: RefRect): Vec2 => ({ x: (r.x0 + r.x1) / 2, y: (r.y0 + r.y1) / 2 });
export const inRect = (p: Vec2, r: RefRect): boolean =>
  p.x >= r.x0 && p.x <= r.x1 && p.y >= r.y0 && p.y <= r.y1;
export const overlaps = (a: RefRect, b: RefRect, gap = 0): boolean =>
  a.x0 - gap <= b.x1 && b.x0 - gap <= a.x1 && a.y0 - gap <= b.y1 && b.y0 - gap <= a.y1;
export const unionRect = (a: RefRect, b: RefRect): RefRect => ({
  x0: Math.min(a.x0, b.x0),
  y0: Math.min(a.y0, b.y0),
  x1: Math.max(a.x1, b.x1),
  y1: Math.max(a.y1, b.y1),
});
/** Vzdálenost dvou obdélníků (0 = dotýkají se). */
export const rectGap = (a: RefRect, b: RefRect): number =>
  Math.hypot(Math.max(0, a.x0 - b.x1, b.x0 - a.x1), Math.max(0, a.y0 - b.y1, b.y0 - a.y1));
