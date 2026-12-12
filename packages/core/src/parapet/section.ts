// Atika v řezu (STAV-plocha-strecha P2, akceptační list 2–3): oplechování koruny (deska plechu se spádem
// do střechy a okapní nosy) a vytažení hydroizolace střechy po líci atiky do výšky povrch + vytažení z typu.
// Výsledek jsou plochy (u, z) s materiálem; section/cut.ts z nich udělá řezané vrstvy.
import { planePolygon, union, type PlanePolygon } from '../covering/polygon.ts';
import { add, leftNormal, mul, norm, sub, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { layerBoundsAt, slabTopAt, slabLayerStack } from '../flat-roof/slab.ts';
import { pointAt } from '../flat-roof/section.ts';
import { lineIntervals, type SectionFrame } from '../section/frame.ts';
import type { Slab } from '../slab/types.ts';
import type { Wall } from '../wall/types.ts';
import { copingShape } from './coping.ts';
import { membraneLayer, parapetEdges, slabUpturn } from './find.ts';

export interface ParapetCut {
  readonly materialId: Id;
  readonly shapes: PlanePolygon[];
  /** Rozsah (u) a spodek pro pás šrafy. */
  readonly u0: number;
  readonly u1: number;
  readonly z0: number;
  readonly thickness: number;
}

/** Svislý průřez hranolu přímkou řezu: lichoběžníky (u, z) se spodkem bottom(p) a vrškem top(p). */
function prismCut(
  f: SectionFrame,
  quad: readonly Vec2[],
  bottom: (p: Vec2) => number,
  top: (p: Vec2) => number,
): Vec2[][] {
  return lineIntervals(f, [quad]).map(([u0, u1]) => {
    const [p0, p1] = [pointAt(f, u0), pointAt(f, u1)];
    return [
      { x: u0, y: bottom(p0) },
      { x: u1, y: bottom(p1) },
      { x: u1, y: top(p1) },
      { x: u0, y: top(p0) },
    ];
  });
}

function toCut(materialId: Id, rings: Vec2[][]): ParapetCut[] {
  const [first, ...rest] = rings.filter((r) => Math.abs((r[1]?.x ?? 0) - (r[0]?.x ?? 0)) > 1e-6);
  if (!first) return [];
  const shapes = union(planePolygon(first), rest);
  const xs = rings.flat().map((p) => p.x);
  const zs = rings.flat().map((p) => p.y);
  const z0 = Math.min(...zs);
  return [
    { materialId, shapes, u0: Math.min(...xs), u1: Math.max(...xs), z0, thickness: Math.max(...zs) - z0 },
  ];
}

/** Oplechování koruny stěny proříznuté rovinou řezu. */
export function copingCut(model: Model, wall: Wall, f: SectionFrame): ParapetCut[] {
  const s = copingShape(model, wall);
  if (!s) return [];
  const rings = s.prisms.flatMap((pr) =>
    prismCut(
      f,
      pr.quad,
      (p) => s.z(p) + pr.from,
      (p) => s.z(p) + pr.to,
    ),
  );
  return toCut(s.materialId, rings);
}

/**
 * Vytažení hydroizolace po líci atik: pás tloušťky hydroizolace uvnitř obrysu střechy u hrany atiky,
 * od horního líce hydroizolace do povrchu + vytažení (Rozhodl Code P2-6).
 */
export function upturnCut(model: Model, slab: Slab, f: SectionFrame): ParapetCut[] {
  const m = membraneLayer(model, slab);
  const layer = slabLayerStack(model, slab).layers[m];
  if (!layer) return [];
  const up = slabUpturn(model, slab);
  return parapetEdges(model, slab).flatMap((e) => {
    // Obrys proti směru hodin: střecha leží vlevo od a → b.
    const t = mul(leftNormal(norm(sub(e.b, e.a))), layer.thickness);
    const quad = [e.a, e.b, add(e.b, t), add(e.a, t)];
    const top = (p: Vec2) => Math.min(e.wallTop, slabTopAt(model, slab, p) + up);
    const bottom = (p: Vec2) => layerBoundsAt(model, slab, p)[m + 1] ?? 0;
    return toCut(layer.materialId, prismCut(f, quad, bottom, top));
  });
}
