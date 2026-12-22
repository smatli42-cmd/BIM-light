// Trámy krovu v IFC (S4a): krokev, kleština… = IfcMember (RAFTER, COLLAR…), sloupek = IfcColumn, obecný
// trám = IfcBeam. Tělo = IfcExtrudedAreaSolid z IfcRectangleProfileDef podél osy (se zakončením konců
// jiným než kolmým IfcFacetedBrep) (místní osa Z = osa trámu,
// X = levý bok, Y = „nahoru“ průřezu); materiál jako IfcMaterialProfileSet typu (průřez + materiál),
// u instance IfcMaterialProfileSetUsage. Typ = IfcMemberType / IfcBeamType / IfcColumnType se značkou.
// Pset_…Common: Reference, Status, LoadBearing.
import {
  beamIfc,
  beamLength,
  beamPartSolids,
  beamSection,
  beamSolid,
  beamVec,
  type Beam,
  type Id,
  type Model,
  type Status,
  type Vec3,
} from '@bim-light/core';
import { dir3, point3, type IfcContext } from './context.ts';
import { derivedGlobalId, modelGlobalId } from './guid.ts';
import { material } from './materials.ts';
import { convexBrep } from './brep.ts';
import { bool, en, str, typed, type Raw } from './step.ts';

const STATUS: Record<Status, string> = { existing: 'EXISTING', demolished: 'DEMOLISH', new: 'NEW' };
const PSET: Record<string, string> = {
  IfcBeam: 'Pset_BeamCommon',
  IfcMember: 'Pset_MemberCommon',
  IfcColumn: 'Pset_ColumnCommon',
};

interface TypeRefs {
  readonly type: Raw;
  readonly profileSet: Raw;
}

const rel = (c: IfcContext, key: string, objects: Raw[], what: Raw) =>
  c.w.add('IfcRelAssociatesMaterial', [
    str(derivedGlobalId(`${key}/material`)),
    null,
    null,
    null,
    objects,
    what,
  ]);

/**
 * Profil průřezu (K3): IfcRectangleProfileDef / IfcRectangleHollowProfileDef (jekl) / IfcIShapeProfileDef /
 * IfcUShapeProfileDef / IfcLShapeProfileDef; střed = střed obalového obdélníku (IFC 4), osa X = levý bok.
 */
function profile(c: IfcContext, name: string, sec: Section, at = { x: 0, y: 0 }): Raw {
  const pos = c.w.add('IfcAxis2Placement2D', [c.w.add('IfcCartesianPoint', [[at.x, at.y]]), null]);
  const [w, h] = [sec.width, sec.height];
  const p = sec.type?.profile;
  const head = [en('AREA'), str(name), pos];
  if (p?.kind === 'rhs') return c.w.add('IfcRectangleHollowProfileDef', [...head, w, h, p.t, null, null]);
  if (p?.kind === 'ipe') return c.w.add('IfcIShapeProfileDef', [...head, w, h, p.tw, p.tf, null, null, null]);
  if (p?.kind === 'u') return c.w.add('IfcUShapeProfileDef', [...head, h, w, p.tw, p.tf, null, null, null]);
  if (p?.kind === 'l') return c.w.add('IfcLShapeProfileDef', [...head, h, w, p.t, null, null, null]);
  return c.w.add('IfcRectangleProfileDef', [...head, w, h]);
}
type Section = ReturnType<typeof beamSection>;

function writeType(c: IfcContext, m: Model, b: Beam, mats: Map<Id, Raw>): TypeRefs {
  const sec = beamSection(m, b);
  const t = sec.type;
  const name = t?.name ?? `${sec.width}/${sec.height}`;
  const { ifcClass, predefined } = beamIfc(b.role, t);
  const key = `${b.typeId}/${ifcClass}/${predefined}`;
  const mat = material(c, m, mats, t?.materialId ?? '');
  const prof = c.w.add('IfcMaterialProfile', [str(name), null, mat, profile(c, name, sec), null, null]);
  const profileSet = c.w.add('IfcMaterialProfileSet', [str(name), null, [prof], null]);
  const type = c.w.add(`${ifcClass}Type`, [
    str(derivedGlobalId(key)),
    null,
    str(name),
    t?.description ? str(t.description) : null,
    null,
    null,
    null,
    str(t?.mark ?? ''),
    null,
    en(predefined),
  ]);
  rel(c, key, [type], profileSet);
  return { type, profileSet };
}

const isSquare = (b: Beam) =>
  (!b.startCut || b.startCut.kind === 'square') && (!b.endCut || b.endCut.kind === 'square');

/** Trám se šikmým / svislým zakončením: IfcFacetedBrep ze stěn těles částí profilu (souřadnice podlaží). */
function brepShape(
  c: IfcContext,
  solids: readonly (readonly (readonly Vec3[])[])[],
  storey: { placement: Raw; elevation: number },
): { place: Raw; body: Raw } {
  const local = (faces: readonly (readonly Vec3[])[]) =>
    faces.map((f) => f.map((p) => ({ x: p.x, y: p.y, z: p.z - storey.elevation })));
  const place = c.w.add('IfcLocalPlacement', [storey.placement, c.origin]);
  const breps = solids.map((faces) => convexBrep(c, local(faces)));
  const rep = c.w.add('IfcShapeRepresentation', [c.body, str('Body'), str('Brep'), breps]);
  return { place, body: c.w.add('IfcProductDefinitionShape', [null, null, [rep]]) };
}

/** Těleso: profil v rovině kolmé k ose, vytažený o délku osy (kolmé řezy obou konců). */
function shape(
  c: IfcContext,
  m: Model,
  b: Beam,
  storey: { placement: Raw; elevation: number },
): { place: Raw; body: Raw } {
  const s = beamSolid(m, b);
  if (!isSquare(b))
    return brepShape(
      c,
      beamPartSolids(m, b).map((x) => x.faces),
      storey,
    );
  const { a, up, left } = s.frame;
  const center = beamVec.mul(
    s.startRing.reduce((p, q) => beamVec.add(p, q), { x: 0, y: 0, z: 0 }),
    1 / 4,
  );
  const off = beamVec.sub(center, s.axis.a);
  const sec = beamSection(m, b);
  const at = point3(c.w, s.axis.a.x, s.axis.a.y, s.axis.a.z - storey.elevation);
  const axes = c.w.add('IfcAxis2Placement3D', [
    at,
    dir3(c.w, a.x, a.y, a.z),
    dir3(c.w, left.x, left.y, left.z),
  ]);
  const place = c.w.add('IfcLocalPlacement', [storey.placement, axes]);
  const prof = profile(c, sec.type?.name ?? '', sec, {
    x: beamVec.dot(off, left),
    y: beamVec.dot(off, up),
  });
  const solid = c.w.add('IfcExtrudedAreaSolid', [prof, c.origin, dir3(c.w, 0, 0, 1), beamLength(b)]);
  const rep = c.w.add('IfcShapeRepresentation', [c.body, str('Body'), str('SweptSolid'), [solid]]);
  return { place, body: c.w.add('IfcProductDefinitionShape', [null, null, [rep]]) };
}

function writePset(c: IfcContext, b: Beam, entity: Raw, ifcClass: string, reference: string) {
  const props: Raw[] = [
    c.w.add('IfcPropertySingleValue', [str('Reference'), null, typed('IFCIDENTIFIER', str(reference)), null]),
    c.w.add('IfcPropertyEnumeratedValue', [
      str('Status'),
      null,
      [typed('IFCLABEL', str(STATUS[b.status]))],
      null,
    ]),
    c.w.add('IfcPropertySingleValue', [str('LoadBearing'), null, typed('IFCBOOLEAN', bool(true)), null]),
  ];
  const pset = c.w.add('IfcPropertySet', [
    str(derivedGlobalId(`${b.id}/pset`)),
    null,
    str(PSET[ifcClass] ?? 'Pset_BeamCommon'),
    null,
    props,
  ]);
  c.w.add('IfcRelDefinesByProperties', [
    str(derivedGlobalId(`${b.id}/pset-rel`)),
    null,
    null,
    null,
    [entity],
    pset,
  ]);
}

/** Zapíše trámy; vrací entity po podlažích a po typech (pro vztahy). */
export function writeBeams(
  c: IfcContext,
  m: Model,
  beams: readonly Beam[],
  storeys: ReadonlyMap<Id, { placement: Raw; elevation: number }>,
): {
  byStorey: Map<Id, Raw[]>;
  byType: Map<string, { type: Raw; els: Raw[] }>;
  byId: Map<Id, Raw>;
} {
  const byId = new Map<Id, Raw>();
  const mats = new Map<Id, Raw>();
  const types = new Map<string, TypeRefs>();
  const byStorey = new Map<Id, Raw[]>();
  const byType = new Map<string, { type: Raw; els: Raw[] }>();
  for (const b of beams)
    c.report.attempt('beam', b.id, () => {
      const st = storeys.get(b.storeyId);
      if (!st) return `podlaží ${b.storeyId} neexistuje`;
      const { ifcClass, predefined } = beamIfc(b.role, m.beamTypes[b.typeId]);
      const key = `${b.typeId}/${ifcClass}/${predefined}`;
      const refs = types.get(key) ?? writeType(c, m, b, mats);
      types.set(key, refs);
      const { place, body } = shape(c, m, b, st);
      const name = beamSection(m, b).type?.name ?? 'Trám';
      const e = c.w.add(ifcClass, [
        str(modelGlobalId(b.id)),
        null,
        str(name),
        null,
        str(name),
        place,
        body,
        null,
        en(predefined),
      ]);
      const usage = c.w.add('IfcMaterialProfileSetUsage', [refs.profileSet, null, null]);
      rel(c, b.id, [e], usage);
      writePset(c, b, e, ifcClass, name);
      byId.set(b.id, e);
      byStorey.set(b.storeyId, [...(byStorey.get(b.storeyId) ?? []), e]);
      byType.set(key, { type: refs.type, els: [...(byType.get(key)?.els ?? []), e] });
    });
  return { byStorey, byType, byId };
}
