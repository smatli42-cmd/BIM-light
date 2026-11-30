// Stěna pod střechou v řezu a v pohledu (střechy S3): řez = úseky přímky řezu v půdorysu hranolů ×
// výška od spodku po šikmý vršek (lichoběžníky); pohled = obrys hranolů promítnutý do roviny výkresu
// (každý trojúhelník půdorysu × výška = konvexní obal šesti bodů), obojí sjednocené.
import { union, type PlanePolygon } from '../covering/polygon.ts';
import { cross, sub, type Vec2 } from '../geometry/index.ts';
import { triangulate } from '../roof/triangulate.ts';
import { atFrame, lineIntervals, toFrame, type SectionFrame } from '../section/frame.ts';
import { baseAt, type Prism } from './prisms.ts';
import { zAt } from './underside.ts';

const unite = (rings: Vec2[][]): PlanePolygon[] => {
  const [first, ...rest] = rings;
  return first ? union([{ outer: first, holes: [] }], rest) : [];
};

/** Plochy (u, z) hranolů proříznutých rovinou řezu, v rozsahu u0–u1 (výchozí celý výkres). */
export function prismCut(
  prisms: readonly Prism[],
  f: SectionFrame,
  u0 = -Infinity,
  u1 = Infinity,
): PlanePolygon[] {
  const rings: Vec2[][] = [];
  for (const part of f.parts) {
    const one = { ...f, parts: [part] };
    for (const p of prisms)
      for (const [a0, a1] of lineIntervals(one, [p.polygon])) {
        const a = Math.max(a0, u0);
        const b = Math.min(a1, u1);
        if (b - a < 1e-6) continue;
        const [qa, qb] = [atFrame(f, a, part.d0), atFrame(f, b, part.d0)];
        const [za, zb] = [zAt(p.top, qa), zAt(p.top, qb)];
        const [ba, bb] = [baseAt(p, qa), baseAt(p, qb)];
        if (za <= ba && zb <= bb) continue;
        rings.push([
          { x: a, y: ba },
          { x: b, y: bb },
          { x: b, y: Math.max(zb, bb) },
          { x: a, y: Math.max(za, ba) },
        ]);
      }
  }
  return unite(rings);
}

/** Konvexní obal (monotónní řetězec), proti směru hodin. */
export function convexHull(pts: readonly Vec2[]): Vec2[] {
  const s = [...pts].sort((a, b) => a.x - b.x || a.y - b.y);
  if (s.length < 3) return s;
  const half = (list: Vec2[]) => {
    const out: Vec2[] = [];
    for (const p of list) {
      while (out.length >= 2) {
        const [a, b] = [out[out.length - 2], out[out.length - 1]] as [Vec2, Vec2];
        if (cross(sub(b, a), sub(p, b)) > 1e-9) break;
        out.pop();
      }
      out.push(p);
    }
    out.pop();
    return out;
  };
  return [...half(s), ...half([...s].reverse())];
}

/** Obrys hranolů v pohledu (u, z). */
export function prismSilhouette(prisms: readonly Prism[], f: SectionFrame): PlanePolygon[] {
  const rings: Vec2[][] = [];
  for (const p of prisms) {
    for (const [i, j, k] of triangulate(p.polygon)) {
      const pts = [p.polygon[i], p.polygon[j], p.polygon[k]] as Vec2[];
      const hull = convexHull(
        pts.flatMap((q) => {
          const u = toFrame(f, q).u;
          const b = baseAt(p, q);
          return [
            { x: u, y: b },
            { x: u, y: Math.max(b, zAt(p.top, q)) },
          ];
        }),
      );
      if (hull.length >= 3) rings.push(hull);
    }
  }
  return unite(rings);
}
