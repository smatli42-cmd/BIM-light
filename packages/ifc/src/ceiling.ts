// Podhled v IFC (návrh podhledů, kap. 3): IfcCovering CEILING s typem IfcCoveringType (skladba = IfcMaterialLayerSet
// zdola nahoru). Tělo = plochy všech úrovní vytažené o tloušťku desek a čela s kaslíky, LED pásky a lištami; rošt a závěsy se nemodelují.
// Samostatný IfcCovering za úroveň a čela jako MOLDING přijdou s P8.
import {
  ceilingArea,
  ceilingBoards,
  ceilingFaces,
  noShapeReason,
  solvedCeilings,
  type CeilingSolved,
  type CeilingType,
  type Id,
  type Model,
  type PlanePolygon,
  type TriMesh,
} from '@bim-light/core';
import { faceSet } from './brep.ts';
import { placement, point2, point3, type IfcContext } from './context.ts';
import { derivedGlobalId, modelGlobalId } from './guid.ts';
import { material } from './materials.ts';
import { quantity, statusProp, textProp, writeProps, writeQuantities } from './props.ts';
import { bool, en, str, type Raw } from './step.ts';

type Storeys = ReadonlyMap<Id, { placement: Raw; elevation: number }>;

function relMaterial(c: IfcContext, key: string, entity: Raw, mat: Raw) {
  const gid = str(derivedGlobalId(`${key}/material`));
  c.w.add('IfcRelAssociatesMaterial', [gid, null, null, null, [entity], mat]);
}

function writeType(c: IfcContext, m: Model, t: CeilingType, mats: Map<Id, Raw>) {
  const layers = t.layers.map((l) =>
    c.w.add('IfcMaterialLayer', [
      material(c, m, mats, l.materialId),
      l.thickness,
      bool(false),
      str(l.name),
      null,
      null,
      null,
    ]),
  );
  const layerSet = c.w.add('IfcMaterialLayerSet', [layers, str(t.name), null]);
  const type = c.w.add('IfcCoveringType', [
    ...[str(modelGlobalId(t.id)), null, str(t.name), null, null, null, null],
    ...[str(t.mark), null, en('CEILING')],
  ]);
  relMaterial(c, t.id, type, layerSet);
  return { type, layerSet };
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

function body(c: IfcContext, m: Model, s: CeilingSolved): Raw {
  const loop = (pts: PlanePolygon['outer']) => {
    const ps = pts.map((p) => point2(c.w, p.x, p.y));
    return c.w.add('IfcPolyline', [[...ps, ps[0] as Raw]]);
  };
  const up = c.w.add('IfcDirection', [[0, 0, 1]]);
  const at = (z: number) =>
    Math.abs(z - s.bottom) < 0.01
      ? c.origin
      : c.w.add('IfcAxis2Placement3D', [point3(c.w, 0, 0, z - s.bottom), null, null]);
  const extruded = (polygons: readonly PlanePolygon[], z0: number, z1: number): Raw[] => {
    const from = at(z0);
    return polygons.map((p) => {
      const profile = p.holes.length
        ? c.w.add('IfcArbitraryProfileDefWithVoids', [en('AREA'), null, loop(p.outer), p.holes.map(loop)])
        : c.w.add('IfcArbitraryClosedProfileDef', [en('AREA'), null, loop(p.outer)]);
      return c.w.add('IfcExtrudedAreaSolid', [profile, from, up, z1 - z0]);
    });
  };
  const faces = ceilingFaces(m, s);
  const solids = [
    ...ceilingBoards(m, s).flatMap((r) => extruded(r.polygons, r.bottom, r.top)),
    ...faces.flatMap((x) => (x.mesh ? [meshBody(c, x.mesh, s.bottom)] : extruded(x.polygons, x.z0, x.z1))),
  ];
  const kind = faces.some((x) => x.mesh) ? 'SurfaceOrSolidModel' : 'SweptSolid';
  const rep = c.w.add('IfcShapeRepresentation', [c.body, str('Body'), str(kind), solids]);
  return c.w.add('IfcProductDefinitionShape', [null, null, [rep]]);
}

function writeCeiling(
  c: IfcContext,
  m: Model,
  s: CeilingSolved,
  storey: { placement: Raw; elevation: number },
): Raw {
  const { ceiling: x, type: t } = s;
  const entity = c.w.add('IfcCovering', [
    ...[str(modelGlobalId(x.id)), null, str(t.name), null, str(t.name)],
    placement(c, storey.placement, { x: 0, y: 0, z: s.bottom - storey.elevation }),
    body(c, m, s),
    str(t.mark),
    en('CEILING'),
  ]);
  writeProps(c, `${x.id}/pset`, entity, 'Pset_CoveringCommon', [
    ...textProp(c, 'Reference', t.name, 'IFCIDENTIFIER'),
    statusProp(c, x.status),
  ]);
  writeQuantities(c, `${x.id}/qto`, entity, 'Qto_CoveringBaseQuantities', [
    quantity(c, 'Length', 'Width', s.regions[0] ? s.regions[0].top - s.regions[0].bottom : 0),
    quantity(c, 'Area', 'NetArea', Math.round(ceilingArea(s) / 1e4) / 100),
  ]);
  return entity;
}

/** Zapíše podhledy hlavního modelu; vrací entity po podlažích a po typech (pro vztahy). */
export function writeCeilings(c: IfcContext, m: Model, storeys: Storeys) {
  const mats = new Map<Id, Raw>();
  const types = new Map<Id, ReturnType<typeof writeType>>();
  const byStorey = new Map<Id, Raw[]>();
  const byType = new Map<string, { type: Raw; els: Raw[] }>();
  const byId = new Map<Id, Raw>();
  const solved = new Map(solvedCeilings(m).map((s) => [s.ceiling.id, s]));
  for (const x of Object.values(m.ceilings)) {
    if (x.variant.kind !== 'main') continue;
    c.report.attempt('ceiling', x.id, () => {
      const storey = storeys.get(x.storeyId);
      const s = solved.get(x.id);
      if (!storey) return `podlaží ${x.storeyId} neexistuje`;
      if (!s) return `typ podhledu ${x.typeId} neexistuje`;
      if (!s.regions.length) return `nemá plochu (${noShapeReason(s)})`;
      const entity = writeCeiling(c, m, s, storey);
      const t = types.get(x.typeId) ?? writeType(c, m, s.type, mats);
      types.set(x.typeId, t);
      relMaterial(c, x.id, entity, t.layerSet);
      const els = [...(byType.get(x.typeId)?.els ?? []), entity];
      byType.set(x.typeId, { type: t.type, els });
      byStorey.set(x.storeyId, [...(byStorey.get(x.storeyId) ?? []), entity]);
      byId.set(x.id, entity);
    });
  }
  return { byStorey, byType, byId };
}
