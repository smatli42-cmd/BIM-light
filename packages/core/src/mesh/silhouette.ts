// Silueta sítě v pohledu (navrh-3d-tvary 5.3): plocha, kterou těleso v pohledu zakryje, i s otvory. Vezmou se
// odvrácené trojúhelníky (každý paprsek těleso opouští odvrácenou plochou), jejich obrysové hrany se promítnou
// a z nich vznikne hranice pokryté oblasti (planar-boundary.ts) – sjednocovat tisíce trojúhelníků není třeba.
// Těleso proříznuté rovinou nebo hloubkou pohledu se ořízne; na vzdáleném konci plochu doplní průřez.
import { unionRings, type PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import { loopsToPolygons } from './loops.ts';
import { crossingPoint, cutLoops } from './plane-cut.ts';
import { regionLoops, type GridSeg } from './planar-boundary.ts';
import { at, eachTriangle, FULL_DEPTH, type DepthRange, type MeshView, type TriMesh } from './types.ts';

/** Dílky mřížky na mm; když se obrys nespojí, zkusí se hrubší. */
const GRIDS = [100, 20, 5];

interface Node {
  readonly p: Vec2;
  readonly d: number;
  /** Index bodu sítě, nebo dvojice bodů hrany proříznuté rovinou. */
  readonly i: number;
  readonly j: number;
}

/** Mnohoúhelník oříznutý v hloubce `d` (zůstane strana ve směru `sign`). */
function clipAt(m: TriMesh, view: MeshView, poly: readonly Node[], d: number, sign: 1 | -1): Node[] {
  if (!Number.isFinite(d)) return [...poly];
  const keep = (q: Node) => (sign > 0 ? q.d >= d : q.d < d);
  return poly.flatMap((a, k) => {
    const b = at(poly, (k + 1) % poly.length);
    const out = keep(a) ? [a] : [];
    if (keep(a) !== keep(b)) {
      // Hrana sítě: týž bod dostane i sousední trojúhelník; hrana po předchozím ořezu leží v trojúhelníku.
      const edge = a.i === a.j && b.i === b.j;
      const t = (d - a.d) / (b.d - a.d);
      const p = edge
        ? view.flat(crossingPoint(m, a.i, b.i, a.d, b.d, d))
        : { x: a.p.x + (b.p.x - a.p.x) * t, y: a.p.y + (b.p.y - a.p.y) * t };
      out.push({ p, d, i: a.i, j: b.i });
    }
    return out;
  });
}

/** Odvrácené trojúhelníky v rovině kresby (po směru hodin), oříznuté hloubkou. */
function backFaces(m: TriMesh, view: MeshView, r: DepthRange): Vec2[][] {
  const nodes = m.points.map((p, i): Node => ({ p: view.flat(p), d: view.depth(p), i, j: i }));
  const whole = nodes.every((n) => n.d >= r.near && n.d < r.far);
  const out: Vec2[][] = [];
  eachTriangle(m, (i, j, k) => {
    const [a, b, c] = [at(nodes, i), at(nodes, j), at(nodes, k)];
    const area = (b.p.x - a.p.x) * (c.p.y - a.p.y) - (b.p.y - a.p.y) * (c.p.x - a.p.x);
    if (area >= -1e-9) return;
    const poly = whole ? [a, b, c] : clipAt(m, view, clipAt(m, view, [a, b, c], r.near, 1), r.far, -1);
    if (poly.length >= 3) out.push(poly.map((n) => n.p));
  });
  return out;
}

function toGrid(rings: readonly (readonly Vec2[])[], o: Vec2, k: number, reverse: boolean): GridSeg[] {
  return rings.flatMap((r) => {
    const g = r.map((p) => [Math.round((p.x - o.x) * k), Math.round((p.y - o.y) * k)] as const);
    return g.map(([ax, ay], i): GridSeg => {
      const [bx, by] = at(g, (i + 1) % g.length);
      return reverse ? { ax: bx, ay: by, bx: ax, by: ay, m: 1 } : { ax, ay, bx, by, m: 1 };
    });
  });
}

/** Plocha, kterou síť v pohledu zakryje (obrysy s otvory). */
export function meshSilhouette(m: TriMesh, view: MeshView, r: DepthRange = FULL_DEPTH): PlanePolygon[] {
  const faces = backFaces(m, view, r);
  const cap = Number.isFinite(r.far) ? (cutLoops(m, view, r.far) ?? []) : [];
  const pts = [...faces, ...cap].flat();
  if (!pts.length) return [];
  const o = { x: Infinity, y: Infinity };
  for (const p of pts) {
    o.x = Math.min(o.x, p.x);
    o.y = Math.min(o.y, p.y);
  }
  for (const k of GRIDS) {
    const loops = regionLoops([...toGrid(faces, o, k, true), ...toGrid(cap, o, k, false)]);
    if (loops)
      return loopsToPolygons(loops.map((l) => l.map(([x, y]) => ({ x: x / k + o.x, y: y / k + o.y }))));
  }
  return loopsToPolygons(unionRings([...faces, ...cap]).flatMap((g) => [g.outer, ...g.holes]));
}
