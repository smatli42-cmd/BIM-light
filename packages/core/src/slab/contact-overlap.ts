// Překryv hrany desky se stěnou po délce (návrh deska-sleduje-stěny 3.2 bod 1, Rozhodl Code 3): délka úsečky,
// která leží na obrysu stěny nebo uvnitř něj (s tolerancí). Obrys stěny je i s napojením v rozích, takže
// vnější líc rohu sahá až k rohu (referenční čára stěny končí dřív).
import { add, cross, dist, dot, mul, sub, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { wallGeometry } from '../wall/geometry.ts';
import type { Wall } from '../wall/types.ts';

/** Vzdálenost bodu od úsečky ab. */
function segDist(p: Vec2, a: Vec2, b: Vec2): number {
  const d = sub(b, a);
  const l2 = dot(d, d);
  const t = l2 < 1e-12 ? 0 : Math.max(0, Math.min(1, dot(sub(p, a), d) / l2));
  return dist(p, add(a, mul(d, t)));
}

const near = (p: Vec2, poly: readonly Vec2[], tol: number) =>
  poly.some((a, i) => segDist(p, a, poly[(i + 1) % poly.length] as Vec2) <= tol);

/** Parametry úsečky p→q, kde se může měnit „na stěně / mimo“: průsečíky s hranami a průměty rohů. */
function breaks(p: Vec2, q: Vec2, poly: readonly Vec2[], tol: number): number[] {
  const d = sub(q, p);
  const l2 = dot(d, d);
  const ts = [0, 1];
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length] as Vec2;
    const e = sub(b, a);
    const den = cross(d, e);
    if (Math.abs(den) > 1e-9) {
      const t = cross(sub(a, p), e) / den;
      const u = cross(sub(a, p), d) / den;
      if (t > 0 && t < 1 && u >= 0 && u <= 1) ts.push(t);
    }
    const t = dot(sub(a, p), d) / l2;
    if (t > 0 && t < 1 && segDist(a, p, q) <= tol) ts.push(t);
  });
  return ts.sort((x, y) => x - y);
}

/** Délka úsečky p→q na obrysu stěny nebo uvnitř něj (mm). */
export function overlapOnWall(model: Model, wall: Wall, p: Vec2, q: Vec2, tol: number): number {
  let outlines: readonly (readonly Vec2[])[];
  try {
    outlines = wallGeometry(model, wall).outlines;
  } catch {
    return 0;
  }
  const len = dist(p, q);
  let total = 0;
  for (const poly of outlines) {
    const ts = breaks(p, q, poly, tol);
    for (let i = 0; i + 1 < ts.length; i++) {
      const [t0, t1] = [ts[i] as number, ts[i + 1] as number];
      if (t1 - t0 < 1e-9) continue;
      const m = add(p, mul(sub(q, p), (t0 + t1) / 2));
      if (pointInPolygon(m, poly) || near(m, poly, tol)) total += (t1 - t0) * len;
    }
  }
  return Math.min(total, len);
}
