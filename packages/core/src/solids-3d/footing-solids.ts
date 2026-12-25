// 3D tělesa základů: hranoly částí ze společného výpočtu (footing/foundation.ts) v barvě materiálu. Základ
// procházející deskou ji vyřízne (návrh základů 3.7).
import type { MultiPolygon } from 'polygon-clipping';
import type { PlanePolygon } from '../covering/polygon.ts';
import { footingFacts, footingSubject } from '../footing/facts.ts';
import { foundation, type FootingBody } from '../footing/foundation.ts';
import { hullEdges, type HullEdge } from '../footing/hull-edges.ts';
import { footingSlabCuts } from '../footing/slab-cuts.ts';
import type { Id } from '../ids/global-id.ts';
import type { Model } from '../model/types.ts';
import type { Slab } from '../slab/types.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { subjectState } from '../view/effective.ts';
import { viewShows } from '../view/hidden.ts';
import type { GraphicView } from '../view/types.ts';
import { loftEdges, loftMesh } from './loft-mesh.ts';
import type { Cutter } from './slice.ts';
import { materialOpacity, type Solid } from './solids.ts';
import { lookOf, withLook, type SurfaceLook } from './surface.ts';

const FALLBACK_COLOR = '#b4b8be';

/** Základ s hotovými tělesy: vstup přírůstkové scény, stejná data = tatáž tělesa. */
export interface ShownFooting {
  readonly id: Id;
  readonly storeyId: Id;
  readonly bodies: readonly FootingBody[];
  /** Hrany zkoseného základu; ostatní je mají z těles. */
  readonly edges: readonly HullEdge[] | null;
  readonly look: SurfaceLook;
}

export function shownFootings(m: Model, view: GraphicView): ShownFooting[] {
  const hulls = hullEdges(m, true);
  return foundation(m).flatMap(({ footing: f, net, cover }) => {
    if (f.variant.kind !== 'main' || !viewShows(m, view, f.id)) return [];
    if (!subjectState(m.display, view, footingSubject(m, f)).visible) return [];
    const { effect } = resolveGraphics(m.display, view, footingFacts(m, f));
    const bodies = cover.length ? [...net, ...cover] : net;
    if (!effect.visible) return [];
    const edges = hulls.get(f.id) ?? null;
    return [{ id: f.id, storeyId: f.storeyId, bodies, edges, look: lookOf(effect) }];
  });
}

const ring = (pts: PlanePolygon['outer']) => pts.map((p): [number, number] => [p.x, p.y]);
const multi = (shape: readonly PlanePolygon[]): MultiPolygon =>
  shape.map((p) => [ring(p.outer), ...p.holes.map(ring)]);

export function footingSolids3d(m: Model, f: ShownFooting): Solid[] {
  const parts = [...new Set(f.bodies.map((b) => b.part))];
  const solids = parts.map((part): Solid => {
    const mat = m.materials[part.materialId];
    const own = f.bodies.filter((b) => b.part === part);
    const look = {
      elementId: f.id,
      materialId: part.materialId,
      color: mat?.color ?? FALLBACK_COLOR,
      opacity: materialOpacity(mat),
    };
    // Zkosený základ je celý síť: hrany má ze společného obrysu, takže na bocích nejsou čáry po výškách.
    const edges = f.edges?.filter((e) => e.part === part) ?? [];
    if (edges.length) {
      const lines = edges.flatMap((e) => [e.a.x, e.a.y, e.za, e.b.x, e.b.y, e.zb]);
      return { ...look, slabs: [], mesh: loftMesh(own), edges: lines };
    }
    if (own.some((b) => b.top)) return { ...look, slabs: [], mesh: loftMesh(own), edges: loftEdges(own) };
    return { ...look, slabs: own.map((b) => ({ z0: b.z0, z1: b.z1, shape: multi(b.shape) })) };
  });
  return withLook(solids, f.look);
}

/** Výřez desky zkoseným základem: obrys dole `footprint`, nahoře `upper`. */
export interface TaperCutter extends Cutter {
  readonly upper?: Cutter['footprint'];
}

/** Čím základy vyříznou desku, kterou procházejí. */
export const footingCutters = (m: Model, slab: Slab): TaperCutter[] =>
  footingSlabCuts(m, slab).map((c) => ({
    footprint: c.shape.outer,
    ...(c.upper && { upper: c.upper.outer }),
    bottom: c.bottom,
    top: c.top,
  }));
