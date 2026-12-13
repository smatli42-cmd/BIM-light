// Deska s výřezy jako konvexní kusy (navrh-editor-skrine 7.2 bod 4): 3D, řez a pohled počítají s konvexními
// tělesy (stair/prism.ts), deska ve tvaru L nebo s výřezem se proto rozloží. Rovina desky (u, v) v mm;
// obrys minus výřezy → kusy bez děr (pásy po přímkách středy výřezů) → trojúhelníky → sloučené konvexní
// mnohoúhelníky (Hertel–Mehlhorn). Hrany 3D kreslí solidEdges jen na lomech, švy kusů nejsou vidět.
import { difference, intersectPolys, rect, type PlanePolygon } from '../covering/polygon.ts';
import { cross, sub, type Vec2 } from '../geometry/index.ts';
import { triangulate } from '../roof/triangulate.ts';
import { signedArea } from '../slab/geometry.ts';

const EPS = 1e-6;
const same = (a: Vec2, b: Vec2) => Math.abs(a.x - b.x) < EPS && Math.abs(a.y - b.y) < EPS;

/** Konvexní mnohoúhelník proti směru hodin (body v řadě vynechané). */
export function isConvex(p: readonly Vec2[]): boolean {
  const n = p.length;
  for (let i = 0; i < n; i++) {
    const a = p[i] as Vec2;
    const b = p[(i + 1) % n] as Vec2;
    const c = p[(i + 2) % n] as Vec2;
    if (cross(sub(b, a), sub(c, b)) < -1e-6) return false;
  }
  return true;
}

/** Sloučení dvou mnohoúhelníků se společnou hranou (a→b v p, b→a v q); null = hranu nemají. */
function joined(p: readonly Vec2[], q: readonly Vec2[]): Vec2[] | null {
  const n = p.length;
  const m = q.length;
  for (let i = 0; i < n; i++) {
    const a = p[i] as Vec2;
    const b = p[(i + 1) % n] as Vec2;
    for (let j = 0; j < m; j++) {
      if (!same(q[j] as Vec2, b) || !same(q[(j + 1) % m] as Vec2, a)) continue;
      const out: Vec2[] = [];
      for (let k = 0; k < n; k++) out.push(p[(i + 1 + k) % n] as Vec2);
      for (let k = 1; k < m - 1; k++) out.push(q[(j + 1 + k) % m] as Vec2);
      return out;
    }
  }
  return null;
}

/** Trojúhelníky sloučené do konvexních mnohoúhelníků, dokud to jde. */
export function mergeConvex(parts: readonly (readonly Vec2[])[]): Vec2[][] {
  const out = parts.map((p) => [...p]);
  for (let changed = true; changed;) {
    changed = false;
    for (let i = 0; i < out.length && !changed; i++)
      for (let j = i + 1; j < out.length && !changed; j++) {
        const u = joined(out[i] as Vec2[], out[j] as Vec2[]);
        if (!u || !isConvex(u)) continue;
        out[i] = u;
        out.splice(j, 1);
        changed = true;
      }
  }
  return out;
}

/** Jednoduchý mnohoúhelník (bez děr) rozložený na konvexní kusy proti směru hodin. */
export function convexOf(outer: readonly Vec2[]): Vec2[][] {
  const pts = signedArea(outer) < 0 ? [...outer].reverse() : [...outer];
  if (isConvex(pts)) return [pts];
  const tris = triangulate(pts).map((t) => t.map((i) => pts[i] as Vec2));
  return mergeConvex(tris.map((t) => (signedArea(t) < 0 ? [...t].reverse() : t)));
}

const centroid = (r: readonly Vec2[]): Vec2 => ({
  x: r.reduce((s, p) => s + p.x, 0) / r.length,
  y: r.reduce((s, p) => s + p.y, 0) / r.length,
});

const swap = (r: readonly Vec2[]): Vec2[] => r.map((x) => ({ x: x.y, y: x.x }));
const swapped = (p: PlanePolygon): PlanePolygon => ({ outer: swap(p.outer), holes: p.holes.map(swap) });

/** Mnohoúhelník s dírami rozřezaný přímkami (v = konst.) středy děr na kusy bez děr. */
function withoutHoles(p: PlanePolygon, depth = 0): Vec2[][] {
  if (!p.holes.length) return [[...p.outer]];
  const vs = p.outer.map((q) => q.y);
  const [lo, hi] = [Math.min(...vs) - 1, Math.max(...vs) + 1];
  const us = p.outer.map((q) => q.x);
  const [u0, u1] = [Math.min(...us) - 1, Math.max(...us) + 1];
  const cuts = [...new Set(p.holes.map((h) => centroid(h).y))].sort((a, b) => a - b);
  const edges = [lo, ...cuts, hi];
  return edges.slice(1).flatMap((v1, i) => {
    const band = { outer: rect(u0, edges[i] as number, u1, v1), holes: [] };
    // Díra, která přímku nepřekročí (zdegenerovaný případ), se zkusí rozříznout napříč (u ↔ v).
    return intersectPolys([p], [band]).flatMap((q) =>
      q.holes.length && depth < 3 ? withoutHoles(swapped(q), depth + 1).map(swap) : [[...q.outer]],
    );
  });
}

/** Deska (obrys v rovině) minus výřezy jako konvexní kusy. */
export function platePieces(
  outline: readonly PlanePolygon[],
  holes: readonly (readonly Vec2[])[] = [],
): Vec2[][] {
  return difference(outline, holes)
    .flatMap((p) => withoutHoles(p))
    .flatMap(convexOf);
}
