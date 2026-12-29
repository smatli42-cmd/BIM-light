// Těleso podhledu v IFC: plochy desek a kolmá čela jako vytažené profily, šikmá a oblá čela jako sítě. Z něj je celý
// podhled v jednom kuse i jeho jednotlivé části (ceiling-parts.ts) a zařízení v něm.
import type { CeilingFace, PlanePolygon, TriMesh } from '@bim-light/core';
import { faceSet } from './brep.ts';
import { point2, point3, type IfcContext } from './context.ts';
import { en, str, type Raw } from './step.ts';

/** Hranol: půdorys v osách umístění a výšky nad ±0,000. */
export interface Prism {
  readonly polygons: readonly PlanePolygon[];
  readonly z0: number;
  readonly z1: number;
}

/** Šikmé a oblé čelo jako síť v umístění podhledu. */
const meshBody = (c: IfcContext, mesh: TriMesh, bottom: number): Raw =>
  faceSet(
    c,
    mesh.points.map((p): [number, number, number] => [p.x, p.y, p.z - bottom]),
    Array.from({ length: mesh.triangles.length / 3 }, (_, i) =>
      [0, 1, 2].map((k) => (mesh.triangles[3 * i + k] as number) + 1),
    ),
  );

/** Hranoly jako IfcExtrudedAreaSolid; `bottom` = výška umístění. */
export function prismSolids(c: IfcContext, bottom: number, prisms: readonly Prism[]): Raw[] {
  const loop = (pts: PlanePolygon['outer']) => {
    const ps = pts.map((p) => point2(c.w, p.x, p.y));
    return c.w.add('IfcPolyline', [[...ps, ps[0] as Raw]]);
  };
  const up = c.w.add('IfcDirection', [[0, 0, 1]]);
  const at = (z: number) =>
    Math.abs(z - bottom) < 0.01
      ? c.origin
      : c.w.add('IfcAxis2Placement3D', [point3(c.w, 0, 0, z - bottom), null, null]);
  return prisms.flatMap(({ polygons, z0, z1 }) => {
    const from = at(z0);
    return polygons.map((p) => {
      const profile = p.holes.length
        ? c.w.add('IfcArbitraryProfileDefWithVoids', [en('AREA'), null, loop(p.outer), p.holes.map(loop)])
        : c.w.add('IfcArbitraryClosedProfileDef', [en('AREA'), null, loop(p.outer)]);
      return c.w.add('IfcExtrudedAreaSolid', [profile, from, up, z1 - z0]);
    });
  });
}

/** Tvar prvku z těles; `mesh` = je mezi nimi síť. */
export function shapeOf(c: IfcContext, solids: readonly Raw[], mesh = false): Raw {
  const kind = mesh ? 'SurfaceOrSolidModel' : 'SweptSolid';
  const rep = c.w.add('IfcShapeRepresentation', [c.body, str('Body'), str(kind), solids]);
  return c.w.add('IfcProductDefinitionShape', [null, null, [rep]]);
}

/** Tvar z desek a čel podhledu v umístění ve výšce `bottom`. */
export function ceilingShape(
  c: IfcContext,
  bottom: number,
  boards: readonly Prism[],
  faces: readonly Pick<CeilingFace, 'mesh' | 'polygons' | 'z0' | 'z1'>[],
): Raw {
  const solids = [
    ...prismSolids(c, bottom, boards),
    ...faces.flatMap((x) => (x.mesh ? [meshBody(c, x.mesh, bottom)] : prismSolids(c, bottom, [x]))),
  ];
  return shapeOf(
    c,
    solids,
    faces.some((x) => x.mesh),
  );
}
