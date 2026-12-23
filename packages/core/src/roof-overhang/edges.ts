// Hranice přesahu střechy (pokyn uživatele 2026-12-01): svislá rovina nad referenční čárou hrany (vnější líc
// zdi) posunutá o odsazení typu; hrany, za kterými má rovina přesah (okap, sousední okapy, štíty).
import type { Model } from '../model/types.ts';
import type { EdgeLine } from '../roof/edge-lines.ts';
import type { RoofGeometry } from '../roof/planes.ts';
import type { Roof } from '../roof/types.ts';
import type { HalfSpace } from '../slab-roof/joint.ts';

/** Odsazení hranice přesahu typu střechy (mm, + ven). */
export const overhangOffset = (model: Model, roof: Roof): number =>
  model.roofTypes[roof.typeId]?.overhang?.offset ?? 0;

/** Vnitřní strana hranice přesahu u hrany obrysu (n · q ≥ c − odsazení). */
export function insideEdge(e: EdgeLine, offset: number): HalfSpace {
  return { n: { x: e.n.x, y: e.n.y, z: 0 }, k: e.c - offset };
}

/** Vnější strana (přesah). */
export const outsideEdge = (e: EdgeLine, offset: number): HalfSpace => {
  const h = insideEdge(e, offset);
  return { n: { x: -h.n.x, y: -h.n.y, z: 0 }, k: -h.k };
};

const cross = (a: EdgeLine, b: EdgeLine) => a.d.x * b.d.y - a.d.y * b.d.x;

/**
 * Hrany obrysu, za kterými má rovina přesah: vlastní hrana (okap), sousední hrany v konvexních rozích
 * (roh valby – přesah za sousední zdí) a štíty, na které rovina naráží. Úžlabí (vnitřní roh) se nebere.
 */
export function overhangEdges(geo: RoofGeometry, plane: number): { eave: number[]; gable: number[] } {
  // eave[0] = vlastní hrana roviny, další = sousední okapy v konvexních rozích.
  const p = geo.planes.find((q) => q.edge === plane);
  const own = geo.edges[plane];
  if (!p || !own) return { eave: [], gable: [] };
  const n = geo.edges.length;
  const [prev, next] = [(plane + n - 1) % n, (plane + 1) % n];
  const convex = (j: number, before: boolean) => {
    const e = geo.edges[j];
    return !!e && (before ? cross(e, own) : cross(own, e)) > 1e-9;
  };
  const side = [prev, next].filter((j, k) => j !== plane && !geo.edges[j]?.gable && convex(j, k === 0));
  // Mezištít stupňovitého domu patří jen vyššímu křídlu: rovina, jejíž okap
  // pokračuje za jeho přímku, přes něj nepřesahuje.
  const within = (j: number) => {
    const g = geo.edges[j];
    return !!g && [own.a, own.b].every((q) => g.n.x * q.x + g.n.y * q.y > g.c - 1);
  };
  const gable = p.bounds.flatMap((b) => (b.kind === 'gable' && within(b.edge) ? [b.edge] : []));
  return { eave: [plane, ...side], gable: [...new Set(gable)].filter((g) => !side.includes(g)) };
}
