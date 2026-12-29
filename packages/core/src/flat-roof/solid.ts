// 3D tělesa desky se spádem (plocha-strecha P1, akceptační list 4): každá vrstva skladby je obecné těleso
// – spodní a horní líc z rovinných ploch spádu (výšky hranic vrstev v jejich vrcholech) a boky po obrysu.
// Výsledek jsou čísla [x, y, z, …] v mm (trojúhelníky a hrany); 3D proud je jen vykreslí. Otvory a ostrovy
// se vyříznou svisle celou skladbou, jen když je volající předá (IFC má otvor jako samostatný prvek).
import { clipSegment } from '../covering/clip-line.ts';
import { difference, planePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import { triangulateShape } from '../geometry/triangulate-rings.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { Slab } from '../slab/types.ts';
import { area, insidePolygon } from './convex.ts';
import { creases } from './creases.ts';
import { layerBoundsAt, layerFaces, slabDrainSurface, slabLayerStack } from './slab.ts';

export interface SlopedLayerMesh {
  readonly layer: number;
  readonly materialId: Id | null;
  /** Trojúhelníky [x, y, z, …] (mm), normály ven z tělesa. */
  readonly mesh: readonly number[];
  /** Hrany jako úsečky [x, y, z, x, y, z, …] (mm). */
  readonly edges: readonly number[];
}

type P3 = readonly [number, number, number];

type Holes = readonly (readonly Vec2[])[];

/** Hrana plochy (těleso vlevo) leží na obrysu desky nebo otvoru: bod těsně za ní je venku. */
function onBoundary(a: Vec2, b: Vec2, outline: readonly Vec2[], holes: Holes): boolean {
  const l = Math.hypot(b.x - a.x, b.y - a.y);
  if (l < 1e-6) return false;
  const m = { x: (a.x + b.x) / 2 + (b.y - a.y) / l, y: (a.y + b.y) / 2 - (b.x - a.x) / l };
  return !insidePolygon(m, outline) || holes.some((h) => insidePolygon(m, h));
}

interface Piece {
  readonly triangles: readonly (readonly [Vec2, Vec2, Vec2])[];
  /** Obvod plochy a otvorů v ní, těleso vždy vlevo. */
  readonly rings: Holes;
}

const wound = (r: readonly Vec2[], ccw: boolean) => (area(r) > 0 === ccw ? r : [...r].reverse());

/** Rovinná plocha spádu bez otvorů, rozdělená na trojúhelníky. */
function pieces(poly: readonly Vec2[], holes: Holes): Piece[] {
  const ring = wound(poly, true);
  if (!holes.length) {
    const triangles = ring.slice(2).map((c, i) => [ring[0], ring[i + 1], c] as [Vec2, Vec2, Vec2]);
    return [{ triangles, rings: [ring] }];
  }
  return difference(planePolygon(ring), holes).map((p) => {
    const outer = wound(p.outer, true);
    const inner = p.holes.map((h) => wound(h, false));
    const all = [outer, ...inner].flat();
    const triangles = triangulateShape(outer, inner).map(
      (t) =>
        wound(
          t.map((i) => all[i] as Vec2),
          true,
        ) as [Vec2, Vec2, Vec2],
    );
    return { triangles, rings: [outer, ...inner] };
  });
}

/** Sítě vrstev desky se spádem; null = deska spád nemá (kreslí se jako rovné vrstvy). */
export function slopedSlabMeshes(model: Model, slab: Slab, holes: Holes = []): SlopedLayerMesh[] | null {
  const surface = slabDrainSurface(model, slab);
  if (!surface) return null;
  const { layers, level } = slabLayerStack(model, slab);
  // Hřbety a úžlabí na horním líci spádové části – s vyrovnávací vrstvou pod ní (P4), jinak navrchu.
  const creaseBound = level >= 0 ? level : layers.length;
  const faces = layerFaces(model, slab, surface).flatMap((f) => pieces(f.poly, holes));
  const at = new Map<string, number[]>();
  const bounds = (p: Vec2) => {
    const key = `${p.x.toFixed(3)},${p.y.toFixed(3)}`;
    let b = at.get(key);
    if (!b) at.set(key, (b = layerBoundsAt(model, slab, p, surface)));
    return b;
  };
  const ridges = creases(surface, slab.outline);
  const solid = holes.length ? difference(planePolygon(slab.outline), holes) : null;
  const top = solid ? ridges.flatMap((c) => clipSegment(solid, c.a, c.b)) : ridges;
  return layers.map((layer, k) => {
    const mesh: number[] = [];
    const edges: number[] = [];
    const v = (p: Vec2, i: number): P3 => [p.x, p.y, bounds(p)[i] ?? 0];
    const tri = (a: P3, b: P3, c: P3) => mesh.push(...a, ...b, ...c);
    const seg = (a: P3, b: P3) => edges.push(...a, ...b);
    for (const f of faces) {
      for (const [a, b, c] of f.triangles) {
        tri(v(a, k + 1), v(b, k + 1), v(c, k + 1));
        tri(v(a, k), v(c, k), v(b, k));
      }
      for (const ring of f.rings)
        ring.forEach((a, i) => {
          const b = ring[(i + 1) % ring.length] as Vec2;
          if (!onBoundary(a, b, slab.outline, holes)) return;
          const [a0, b0, a1, b1] = [v(a, k), v(b, k), v(a, k + 1), v(b, k + 1)];
          tri(a0, b0, b1);
          tri(a0, b1, a1);
          seg(a0, b0);
          seg(a1, b1);
          seg(a0, a1);
        });
    }
    if (k === creaseBound - 1) for (const c of top) seg(v(c.a, k + 1), v(c.b, k + 1));
    return { layer: k, materialId: layer.materialId ?? null, mesh, edges };
  });
}
