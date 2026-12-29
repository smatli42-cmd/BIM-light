// Oplechování koruny stěny v IFC (STAV-plocha-strecha P2, akceptační list 7): IfcCovering druhu COPING (výčet ho má
// až v IFC4.3, v IFC4 je to USERDEFINED s ObjectType „COPING“), tělo = deska plechu a okapní nosy jako
// IfcFacetedBrep, materiál plechu, IfcRelCoversBldgElements ke stěně.
import { copingShape, type Id, type Model, type Wall } from '@bim-light/core';
import { facetedBrep } from './brep.ts';
import { placement, type IfcContext } from './context.ts';
import { derivedGlobalId } from './guid.ts';
import { material } from './materials.ts';
import { en, str, type Raw } from './step.ts';

/** Oplechování stěny (souřadnice v umístění podlaží); null = stěna ho nemá. */
export function writeCoping(
  c: IfcContext,
  m: Model,
  wall: Wall,
  wallEntity: Raw,
  storey: { placement: Raw; elevation: number },
  mats: Map<Id, Raw>,
): Raw | null {
  const s = copingShape(m, wall);
  if (!s) return null;
  const at = (from: number) => (p: { x: number; y: number }) => ({
    x: p.x,
    y: p.y,
    z: s.z(p) + from - storey.elevation,
  });
  const items = s.prisms.map((pr) =>
    facetedBrep(c, { bottom: pr.quad.map(at(pr.from)), top: pr.quad.map(at(pr.to)) }),
  );
  const rep = c.w.add('IfcShapeRepresentation', [c.body, str('Body'), str('Brep'), items]);
  const shape = c.w.add('IfcProductDefinitionShape', [null, null, [rep]]);
  const key = `${wall.id}/coping`;
  const e = c.w.add('IfcCovering', [
    str(derivedGlobalId(key)),
    null,
    str('Oplechování koruny'),
    null,
    str('COPING'),
    placement(c, storey.placement, { x: 0, y: 0, z: 0 }),
    shape,
    null,
    en('USERDEFINED'),
  ]);
  c.w.add('IfcRelAssociatesMaterial', [
    str(derivedGlobalId(`${key}/material`)),
    null,
    null,
    null,
    [e],
    material(c, m, mats, s.materialId),
  ]);
  c.w.add('IfcRelCoversBldgElements', [
    str(derivedGlobalId(`${key}/covers`)),
    null,
    null,
    null,
    wallEntity,
    [e],
  ]);
  return e;
}
