// Stěna pod střechou v řezu a v pohledu (střechy S3): řez = úseky přímky řezu v půdorysu hranolů ×
// výška od spodku po šikmý vršek (lichoběžníky); pohled = obrys hranolů promítnutý do roviny výkresu
// (každý trojúhelník půdorysu × výška = konvexní obal šesti bodů), obojí sjednocené.
import { union, type PlanePolygon } from '../covering/polygon.ts';
import { cross, sub, type Vec2 } from '../geometry/index.ts';
import { triangulate } from '../roof/triangulate.ts';
import { atFrame, lineIntervals, toFrame, type SectionFrame } from '../section/frame.ts';
import { lastPoint } from '../section/last-point.ts';
import type { RiseDepth } from '../section/surface-depth.ts';
import { baseAt, type Prism } from './prisms.ts';
import { zAt } from './underside.ts';

/** Místa po délce výkresu, která se liší jen šumem výpočtu (mm), se srovnají; jinak by mezi hranoly zůstal šev. */
const NOISE = 1e-6;

function aligned(rings: readonly Vec2[][]): Vec2[][] {
  const xs = [...new Set(rings.flat().map((p) => p.x))].sort((a, b) => a - b);
  const to = new Map<number, number>();
  let kept = -Infinity;
  for (const x of xs) {
    if (x - kept > NOISE) kept = x;
    else to.set(x, kept);
  }
  return to.size ? rings.map((r) => r.map((p) => ({ x: to.get(p.x) ?? p.x, y: p.y }))) : [...rings];
}

const unite = (rings: Vec2[][]): PlanePolygon[] => {
  const [first, ...rest] = aligned(rings);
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

/** Hrana půdorysu hranolu převedená do výkresu. */
interface Side {
  readonly a: Vec2;
  readonly b: Vec2;
  readonly fa: { readonly u: number; readonly d: number };
  readonly fb: { readonly u: number; readonly d: number };
}

const sidesOf = (p: Prism, f: SectionFrame): Side[] => {
  const at = p.polygon.map((q) => toFrame(f, q));
  return p.polygon.map((a, i) => {
    const k = (i + 1) % p.polygon.length;
    return { a, b: p.polygon[k] as Vec2, fa: at[i] as Side['fa'], fb: at[k] as Side['fb'] };
  });
};

/** Nejbližší a nejvzdálenější místo hranolu na svislé rovině u: hloubka za rovinou úseku (`d0`) a výška vršku. */
function sideProfile(p: Prism, sides: readonly Side[], u: number, d0: number) {
  const pts: { d: number; z: number }[] = [];
  for (const { a, b, fa, fb } of sides) {
    if (Math.min(fa.u, fb.u) > u + 0.5 || Math.max(fa.u, fb.u) < u - 0.5) continue;
    const flat = Math.abs(fb.u - fa.u) < 1;
    const ts = flat ? [0, 1] : [Math.max(0, Math.min(1, (u - fa.u) / (fb.u - fa.u)))];
    for (const t of ts)
      pts.push({
        d: fa.d + (fb.d - fa.d) * t - d0,
        z: zAt(p.top, { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }),
      });
  }
  pts.sort((x, y) => x.d - y.d);
  const [near, far] = [pts[0], pts[pts.length - 1]];
  return near && far ? { near, far } : null;
}

/** Nejnižší místo vršku hranolů v úseku u0–u1 (Infinity = žádný tam není). */
function lowestTop(prisms: readonly Prism[], sides: readonly Side[][], u0: number, u1: number): number {
  let low = Infinity;
  prisms.forEach((p, i) => {
    for (const { a, b, fa, fb } of sides[i] ?? []) {
      if (Math.max(fa.u, fb.u) < u0 || Math.min(fa.u, fb.u) > u1) continue;
      const du = fb.u - fa.u;
      const at = (u: number) => Math.max(0, Math.min(1, (u - fa.u) / du));
      for (const t of Math.abs(du) < 1e-6 ? [0, 1] : [at(u0), at(u1)])
        low = Math.min(low, zAt(p.top, { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }));
    }
  });
  return low;
}

/** Nejmenší hloubka, ve které vršek hranolů dosáhne výšky bodu výkresu (Infinity = nikde). */
export function prismRise(prisms: readonly Prism[], f: SectionFrame): RiseDepth {
  const TOL = 1;
  let known: Side[][] | null = null;
  const all = () => (known ??= prisms.map((p) => sidesOf(p, f)));
  const depth = lastPoint(({ x: u, y: z }) => {
    const sides = all();
    const d0 = f.parts.find((x) => u >= x.u0 - 1 && u <= x.u1 + 1)?.d0 ?? 0;
    let best = Infinity;
    prisms.forEach((p, i) => {
      const found = sideProfile(p, sides[i] ?? [], u, d0);
      if (!found) return;
      const { near: a, far: b } = found;
      if (a.z >= z - TOL) best = Math.min(best, a.d);
      else if (b.z >= z - TOL) best = Math.min(best, a.d + ((b.d - a.d) * (z - a.z)) / (b.z - a.z));
    });
    return best;
  });
  return Object.assign(depth, { fullTo: (u0: number, u1: number) => lowestTop(prisms, all(), u0, u1) });
}
