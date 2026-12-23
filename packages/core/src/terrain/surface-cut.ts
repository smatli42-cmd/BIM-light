// Řezání kusů povrchu terénu: vodorovnou a svislou rovinou a obrysem stavby (surface-3d.ts).
import { difference } from '../covering/polygon.ts';
import { vec, type Vec2 } from '../geometry/index.ts';
import { triangulateShape } from '../geometry/triangulate-rings.ts';
import type { P3 } from './field.ts';
import type { HalfPlane } from './region.ts';

export const lerp = (a: P3, b: P3, t: number): P3 => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

/** Mnohoúhelník rozdělený vodorovnou rovinou: [pod, nad]. */
export function splitZ(poly: readonly P3[], z: number): [P3[], P3[]] {
  const [low, high]: [P3[], P3[]] = [[], []];
  poly.forEach((a, k) => {
    const b = poly[(k + 1) % poly.length] as P3;
    (a[2] <= z ? low : high).push(a);
    if (a[2] <= z === b[2] <= z) return;
    const q = lerp(a, b, (z - a[2]) / (b[2] - a[2]));
    low.push(q);
    high.push(q);
  });
  return [low.length >= 3 ? low : [], high.length >= 3 ? high : []];
}

/** Trojúhelník oříznutý svislými rovinami; výška přímkově po hranách. */
export function clipToRegion(t: readonly P3[], planes: readonly HalfPlane[]): P3[] {
  let poly = [...t];
  for (const h of planes) {
    const d = (p: P3) => (p[0] - h.at.x) * h.n.x + (p[1] - h.at.y) * h.n.y;
    const out: P3[] = [];
    poly.forEach((a, k) => {
      const b = poly[(k + 1) % poly.length] as P3;
      const [da, db] = [d(a), d(b)];
      if (da >= 0) out.push(a);
      if (da >= 0 !== db >= 0) out.push(lerp(a, b, da / (da - db)));
    });
    poly = out;
    if (poly.length < 3) return [];
  }
  return poly;
}

/** Rovinný kus povrchu minus obrys, jako trojúhelníky. */
export function outside(poly: readonly P3[], ring: readonly Vec2[]): P3[][] {
  if (poly.length < 3) return [];
  const plane = planeOf(poly);
  if (!plane) return [];
  const rest = difference([{ outer: poly.map((p) => vec(p[0], p[1])), holes: [] }], [ring]);
  return rest.flatMap((r) => {
    const pts = [r.outer, ...r.holes].flat();
    return triangulateShape(r.outer, r.holes).map((t) =>
      t.map((i): P3 => {
        const p = pts[i] as Vec2;
        return [p.x, p.y, plane(p)];
      }),
    );
  });
}

/** Výška v rovině kusu povrchu; svislý nebo nulový kus null. */
function planeOf(poly: readonly P3[]): ((p: Vec2) => number) | null {
  const a = poly[0] as P3;
  for (let i = 1; i + 1 < poly.length; i++) {
    const [b, c] = [poly[i] as P3, poly[i + 1] as P3];
    const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const det = ux * vy - uy * vx;
    if (Math.abs(det) < 1) continue;
    const [gx, gy] = [(uz * vy - uy * vz) / det, (ux * vz - uz * vx) / det];
    return (p) => a[2] + gx * (p.x - a[0]) + gy * (p.y - a[1]);
  }
  return null;
}

/** Průsečíky úsečky s obrysem jako t (0–1). */
export function crossings(a: Vec2, b: Vec2, ring: readonly Vec2[]): number[] {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  return ring.flatMap((p, k) => {
    const q = ring[(k + 1) % ring.length] as Vec2;
    const [ex, ey] = [q.x - p.x, q.y - p.y];
    const det = dx * ey - dy * ex;
    if (Math.abs(det) < 1e-9) return [];
    const t = ((p.x - a.x) * ey - (p.y - a.y) * ex) / det;
    const s = ((p.x - a.x) * dy - (p.y - a.y) * dx) / det;
    return t > 0 && t < 1 && s >= 0 && s <= 1 ? [t] : [];
  });
}
