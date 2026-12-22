// Zábradlí v IFC (katalog-schodiste 38, S3): IfcRailing samostatně v podlaží (jako Revit), PredefinedType
// GUARDRAIL (ochranné zábradlí), typ IfcRailingType se značkou. Tělo = IfcFacetedBrep z konvexních těles dílů
// (madlo, sloupky, výplň) v souřadnicích podlaží; materiál madla (IfcRelAssociatesMaterial). Pset_RailingCommon:
// Reference, Height, Diameter (kulaté madlo), Status. Vazba ke schodišti (IfcRelConnectsElements) až s exportem
// schodiště (S5b).
import {
  isRoundRail,
  railingGeometry,
  railingSolids,
  type Id,
  type Model,
  type Railing,
  type Status,
} from '@bim-light/core';
import { type IfcContext } from './context.ts';
import { derivedGlobalId, modelGlobalId } from './guid.ts';
import { material } from './materials.ts';
import { convexBrep } from './brep.ts';
import { en, real, str, typed, type Raw } from './step.ts';

const STATUS: Record<Status, string> = { existing: 'EXISTING', demolished: 'DEMOLISH', new: 'NEW' };

type Storey = { placement: Raw; elevation: number };

function writeType(c: IfcContext, m: Model, typeId: Id, mats: Map<Id, Raw>): Raw {
  const t = m.railingTypes[typeId];
  const type = c.w.add('IfcRailingType', [
    str(derivedGlobalId(`${typeId}/railing-type`)),
    null,
    str(t?.name ?? 'Zábradlí'),
    t?.description ? str(t.description) : null,
    null,
    null,
    null,
    str(t?.mark ?? ''),
    null,
    en('GUARDRAIL'),
  ]);
  const matId = t?.topRail.materialId;
  if (matId)
    c.w.add('IfcRelAssociatesMaterial', [
      str(derivedGlobalId(`${typeId}/railing-material`)),
      null,
      null,
      null,
      [type],
      material(c, m, mats, matId),
    ]);
  return type;
}

function writePset(
  c: IfcContext,
  r: Railing,
  entity: Raw,
  name: string,
  height: number,
  diameter: number | null,
) {
  const prop = (n: string, v: Raw) => c.w.add('IfcPropertySingleValue', [str(n), null, v, null]);
  const props: Raw[] = [
    prop('Reference', typed('IFCIDENTIFIER', str(name))),
    prop('Height', typed('IFCPOSITIVELENGTHMEASURE', { raw: real(Math.round(height)) })),
    c.w.add('IfcPropertyEnumeratedValue', [
      str('Status'),
      null,
      [typed('IFCLABEL', str(STATUS[r.status]))],
      null,
    ]),
  ];
  if (diameter) props.push(prop('Diameter', typed('IFCPOSITIVELENGTHMEASURE', { raw: real(diameter) })));
  const pset = c.w.add('IfcPropertySet', [
    str(derivedGlobalId(`${r.id}/pset`)),
    null,
    str('Pset_RailingCommon'),
    null,
    props,
  ]);
  c.w.add('IfcRelDefinesByProperties', [
    str(derivedGlobalId(`${r.id}/pset-rel`)),
    null,
    null,
    null,
    [entity],
    pset,
  ]);
}

/** Zapíše zábradlí; vrací entity po podlažích a po typech (pro vztahy). */
export function writeRailings(
  c: IfcContext,
  m: Model,
  railings: readonly Railing[],
  storeys: ReadonlyMap<Id, Storey>,
): { byStorey: Map<Id, Raw[]>; byType: Map<string, { type: Raw; els: Raw[] }>; byId: Map<Id, Raw> } {
  const byId = new Map<Id, Raw>();
  const byStorey = new Map<Id, Raw[]>();
  const byType = new Map<string, { type: Raw; els: Raw[] }>();
  const types = new Map<Id, Raw>();
  const mats = new Map<Id, Raw>();
  for (const r of railings)
    c.report.attempt('railing', r.id, () => {
      const st = storeys.get(r.storeyId);
      if (!st) return `podlaží ${r.storeyId} neexistuje`;
      const g = railingGeometry(m, r);
      if (typeof g === 'string') return g;
      const type = types.get(r.typeId) ?? writeType(c, m, r.typeId, mats);
      types.set(r.typeId, type);
      const local = (f: readonly { x: number; y: number; z: number }[]) =>
        f.map((p) => ({ x: p.x, y: p.y, z: p.z - st.elevation }));
      const breps = railingSolids(g.parts).map((x) => convexBrep(c, x.faces.map(local)));
      const rep = c.w.add('IfcShapeRepresentation', [c.body, str('Body'), str('Brep'), breps]);
      const body = c.w.add('IfcProductDefinitionShape', [null, null, [rep]]);
      const place = c.w.add('IfcLocalPlacement', [st.placement, c.origin]);
      const name = g.type.name;
      const e = c.w.add('IfcRailing', [
        str(modelGlobalId(r.id)),
        null,
        str(name),
        null,
        str(name),
        place,
        body,
        null,
        en('GUARDRAIL'),
      ]);
      const round = isRoundRail(g.type.topRail.profile) ? g.type.topRail.width : null;
      writePset(c, r, e, name, g.height, round);
      byId.set(r.id, e);
      byStorey.set(r.storeyId, [...(byStorey.get(r.storeyId) ?? []), e]);
      byType.set(r.typeId, { type, els: [...(byType.get(r.typeId)?.els ?? []), e] });
    });
  return { byStorey, byType, byId };
}
