// Měřit (AutoCAD DIST / AREA / MEASUREGEOM, Archicad Měřit; návrh Editor 2D -2, 4.2): vzdálenost a úhel mezi
// body, plocha a obvod mnohoúhelníku z bodů; délka a plocha uzavřených tvarů (šrafa bez ostrůvků). Nic nemění.
import { dist, type Vec2 } from '../../geometry/index.ts';
import { draftSignedArea, hatchArea, shapeLength } from '../path.ts';
import type { DraftShape } from '../types.ts';

const r1 = (v: number) => Math.round(v * 10) / 10;

export interface PointsMeasure {
  /** Délka lomené čáry bodů (u dvou bodů vzdálenost). */
  readonly distance: number;
  readonly dx: number;
  readonly dy: number;
  /** Úhel prvního úseku od vodorovné (°, proti směru hodin). */
  readonly angleDeg: number;
  /** Od tří bodů: plocha (mm²) a obvod uzavřeného mnohoúhelníku. */
  readonly area?: number;
  readonly perimeter?: number;
}

export function measurePoints(pts: readonly Vec2[]): PointsMeasure {
  const a = pts[0] ?? { x: 0, y: 0 };
  const b = pts[1] ?? a;
  let distance = 0;
  for (let i = 1; i < pts.length; i++) distance += dist(pts[i - 1] as Vec2, pts[i] as Vec2);
  const base = {
    distance: r1(distance),
    dx: r1(b.x - a.x),
    dy: r1(b.y - a.y),
    angleDeg: r1((Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI),
  };
  if (pts.length < 3) return base;
  let area = 0;
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length] as Vec2;
    area += p.x * q.y - q.x * p.y;
  });
  const closing = dist(pts[pts.length - 1] as Vec2, a);
  return { ...base, area: Math.round(Math.abs(area) / 2), perimeter: r1(distance + closing) };
}

/** Plocha uzavřeného tvaru v mm² (null = tvar není uzavřený). */
export function shapeArea(s: DraftShape): number | null {
  if (s.kind === 'circle') return Math.PI * s.radius * s.radius;
  if (s.kind === 'hatch') return hatchArea(s);
  if (s.kind === 'polyline' && s.path.closed) return Math.abs(draftSignedArea(s.path));
  return null;
}

export interface ShapeMeasure {
  readonly length: number;
  readonly area: number | null;
}

export const measureShape = (s: DraftShape): ShapeMeasure => {
  const area = shapeArea(s);
  return { length: r1(shapeLength(s)), area: area === null ? null : Math.round(area) };
};
