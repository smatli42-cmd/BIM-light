// Tělesa základů a desek kolem nich v IFC: svislý hranol = vytažený profil, zkosený kus = plnostěnné těleso
// (IfcFacetedBrep), s dírou uzavřená síť. Druh zastoupení odpovídá tomu, co v něm je.
import { type Loft, type PlanePolygon } from '@bim-light/core';
import { loftDiagonal, loftMesh } from '@bim-light/core/solids-3d';
import { facetedBrep, meshFaceSet } from './brep.ts';
import { point2, type IfcContext } from './context.ts';
import { profileOf } from './slab-joint.ts';
import { str, type Raw } from './step.ts';

type Kind = 'swept' | 'brep' | 'mesh';
export interface LoftItem {
  readonly kind: Kind;
  readonly raw: Raw;
}

function tapered(c: IfcContext, l: Loft, p: PlanePolygon, q: PlanePolygon, z0: number): LoftItem {
  if (p.holes.length)
    return { kind: 'mesh', raw: meshFaceSet(c, loftMesh([{ ...l, shape: [p], top: [q] }]), z0) };
  const at = (r: PlanePolygon['outer'], z: number) => r.map(({ x, y }) => ({ x, y, z: z - z0 }));
  return {
    kind: 'brep',
    raw: facetedBrep(c, { bottom: at(p.outer, l.z0), top: at(q.outer, l.z1) }, loftDiagonal),
  };
}

/** Tělesa s výškami od `z0`. */
export function loftItems(c: IfcContext, list: readonly Loft[], z0: number): LoftItem[] {
  const up = c.w.add('IfcDirection', [[0, 0, 1]]);
  return list.flatMap((l) => {
    if (l.top) return l.shape.map((p, i) => tapered(c, l, p, l.top?.[i] ?? p, z0));
    const dz = l.z0 - z0;
    const loc = () => c.w.add('IfcCartesianPoint', [[0, 0, dz]]);
    const at = Math.abs(dz) < 0.01 ? c.origin : c.w.add('IfcAxis2Placement3D', [loc(), null, null]);
    return l.shape.map((p): LoftItem => {
      const profile = profileOf(c, p, (q) => point2(c.w, q.x, q.y));
      return { kind: 'swept', raw: c.w.add('IfcExtrudedAreaSolid', [profile, at, up, l.z1 - l.z0]) };
    });
  });
}

/** Zastoupení „Body“ z těles. */
export function loftRep(c: IfcContext, items: readonly LoftItem[]): Raw {
  const kinds = new Set(items.map((x) => x.kind));
  const type = kinds.has('mesh')
    ? kinds.size > 1
      ? 'SurfaceOrSolidModel'
      : 'Tessellation'
    : kinds.has('brep')
      ? kinds.size > 1
        ? 'SolidModel'
        : 'Brep'
      : 'SweptSolid';
  return c.w.add('IfcShapeRepresentation', [c.body, str('Body'), str(type), items.map((x) => x.raw)]);
}
