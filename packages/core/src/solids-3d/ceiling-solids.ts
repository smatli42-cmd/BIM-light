// 3D tělesa podhledů: desky skladby v ploše ze společného výpočtu (ceiling/solve.ts) v barvě materiálu; rošt ani
// závěsy se nemodelují (návrh podhledů, kap. 5).
import type { MultiPolygon } from 'polygon-clipping';
import type { PlanePolygon } from '../covering/polygon.ts';
import { shownCeilings } from '../ceiling/shown.ts';
import type { CeilingRegion } from '../ceiling/solve.ts';
import type { Id } from '../ids/global-id.ts';
import type { Model } from '../model/types.ts';
import type { GraphicView } from '../view/types.ts';
import { materialOpacity, type Solid } from './solids.ts';
import { lookOf, withLook, type SurfaceLook } from './surface.ts';

const FALLBACK_COLOR = '#e4e4df';

/** Podhled s hotovými plochami: vstup přírůstkové scény, stejná data = tatáž tělesa. */
export interface ShownCeilingBody {
  readonly id: Id;
  readonly storeyId: Id;
  readonly regions: readonly CeilingRegion[];
  readonly look: SurfaceLook;
}

export const shownCeilingBodies = (m: Model, view: GraphicView): ShownCeilingBody[] =>
  shownCeilings(m, view).map(({ s, g }) => ({
    id: s.ceiling.id,
    storeyId: s.ceiling.storeyId,
    regions: s.regions,
    look: lookOf(g.effect),
  }));

const ring = (pts: PlanePolygon['outer']) => pts.map((p): [number, number] => [p.x, p.y]);
const multi = (shape: readonly PlanePolygon[]): MultiPolygon =>
  shape.map((p) => [ring(p.outer), ...p.holes.map(ring)]);

export function ceilingSolids3d(m: Model, c: ShownCeilingBody): Solid[] {
  const solids = c.regions.flatMap((r) => {
    let z = r.bottom;
    return r.type.layers.map((l): Solid => {
      const mat = m.materials[l.materialId];
      const z0 = z;
      z += l.thickness;
      return {
        elementId: c.id,
        materialId: l.materialId,
        color: mat?.color ?? FALLBACK_COLOR,
        opacity: materialOpacity(mat),
        slabs: [{ z0, z1: z, shape: multi(r.polygons) }],
      };
    });
  });
  return withLook(solids, c.look);
}
