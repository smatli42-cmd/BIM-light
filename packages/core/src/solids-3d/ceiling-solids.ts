// 3D tělesa podhledů: desky skladby v ploše úrovní a svislá čela ze společného výpočtu (ceiling/solve.ts) v barvě materiálu; rošt ani
// závěsy se nemodelují (návrh podhledů, kap. 5).
import type { MultiPolygon } from 'polygon-clipping';
import type { PlanePolygon } from '../covering/polygon.ts';
import { ceilingFaces, type CeilingFace } from '../ceiling/edges.ts';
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
  readonly faces: readonly CeilingFace[];
  readonly look: SurfaceLook;
}

export const shownCeilingBodies = (m: Model, view: GraphicView): ShownCeilingBody[] =>
  shownCeilings(m, view).map(({ s, g }) => ({
    id: s.ceiling.id,
    storeyId: s.ceiling.storeyId,
    regions: s.regions,
    faces: ceilingFaces(m, s),
    look: lookOf(g.effect),
  }));

const ring = (pts: PlanePolygon['outer']) => pts.map((p): [number, number] => [p.x, p.y]);
const multi = (shape: readonly PlanePolygon[]): MultiPolygon =>
  shape.map((p) => [ring(p.outer), ...p.holes.map(ring)]);

export function ceilingSolids3d(m: Model, c: ShownCeilingBody): Solid[] {
  const solid = (materialId: Id, z0: number, z1: number, polygons: readonly PlanePolygon[]): Solid => {
    const mat = m.materials[materialId];
    return {
      elementId: c.id,
      materialId,
      color: mat?.color ?? FALLBACK_COLOR,
      opacity: materialOpacity(mat),
      slabs: [{ z0, z1, shape: multi(polygons) }],
    };
  };
  const boards = c.regions.flatMap((r) => {
    let z = r.bottom;
    return r.type.layers.map((l) => {
      const z0 = z;
      z += l.thickness;
      return solid(l.materialId, z0, z, r.polygons);
    });
  });
  const faces = c.faces.map((x) => solid(x.type.layers[0]?.materialId ?? '', x.z0, x.z1, x.polygons));
  return withLook([...boards, ...faces], c.look);
}
