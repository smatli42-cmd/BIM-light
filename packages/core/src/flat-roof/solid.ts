// 3D tělesa desky se spádem (plocha-strecha P1, akceptační list 4): každá vrstva skladby je obecné těleso
// – spodní a horní líc z rovinných ploch spádu (výšky hranic vrstev v jejich vrcholech) a boky po obrysu.
// Výsledek jsou čísla [x, y, z, …] v mm (trojúhelníky a hrany); 3D proud je jen vykreslí. Otvory a ostrovy
// desky se zatím nevyřezávají (Rozhodl Code 5, vyřeší se u světlíku).
import type { Vec2 } from '../geometry/index.ts';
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

/** Hrana plochy leží na obrysu desky (bod těsně za ní je venku). */
function onBoundary(a: Vec2, b: Vec2, ccw: number, outline: readonly Vec2[]): boolean {
  const l = Math.hypot(b.x - a.x, b.y - a.y);
  if (l < 1e-6) return false;
  const m = {
    x: (a.x + b.x) / 2 + (ccw * (b.y - a.y) * 1) / l,
    y: (a.y + b.y) / 2 - (ccw * (b.x - a.x) * 1) / l,
  };
  return !insidePolygon(m, outline);
}

/** Sítě vrstev desky se spádem; null = deska spád nemá (kreslí se jako rovné vrstvy). */
export function slopedSlabMeshes(model: Model, slab: Slab): SlopedLayerMesh[] | null {
  const surface = slabDrainSurface(model, slab);
  if (!surface) return null;
  const { layers, level } = slabLayerStack(model, slab);
  // Hřbety a úžlabí na horním líci spádové části – s vyrovnávací vrstvou pod ní (P4), jinak navrchu.
  const creaseBound = level >= 0 ? level : layers.length;
  const faces = layerFaces(model, slab, surface);
  const at = new Map<string, number[]>();
  const bounds = (p: Vec2) => {
    const key = `${p.x.toFixed(3)},${p.y.toFixed(3)}`;
    let b = at.get(key);
    if (!b) at.set(key, (b = layerBoundsAt(model, slab, p, surface)));
    return b;
  };
  const top = creases(surface, slab.outline);
  return layers.map((layer, k) => {
    const mesh: number[] = [];
    const edges: number[] = [];
    const v = (p: Vec2, i: number): P3 => [p.x, p.y, bounds(p)[i] ?? 0];
    const tri = (a: P3, b: P3, c: P3) => mesh.push(...a, ...b, ...c);
    const seg = (a: P3, b: P3) => edges.push(...a, ...b);
    for (const f of faces) {
      const ccw = area(f.poly) > 0 ? 1 : -1;
      const ring = ccw > 0 ? f.poly : [...f.poly].reverse();
      for (let i = 1; i + 1 < ring.length; i++) {
        const [a, b, c] = [ring[0], ring[i], ring[i + 1]] as Vec2[];
        tri(v(a as Vec2, k + 1), v(b as Vec2, k + 1), v(c as Vec2, k + 1));
        tri(v(a as Vec2, k), v(c as Vec2, k), v(b as Vec2, k));
      }
      ring.forEach((a, i) => {
        const b = ring[(i + 1) % ring.length] as Vec2;
        if (!onBoundary(a, b, 1, slab.outline)) return;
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
