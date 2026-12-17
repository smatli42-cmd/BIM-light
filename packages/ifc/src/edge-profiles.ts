// Čelní prkno a okapní žlab v IFC (STAV-strechy P3, akceptační list 5): žlab IfcPipeSegment GUTTER, prkno
// IfcCovering CLADDING; obojí jako část střechy (IfcRelAggregates s rovinami), tělo IfcFacetedBrep
// (průřez protažený po hraně, čela v rovině průřezu), materiál profilu.
import { roofEdgeSolids, type Id, type Model, type Roof } from '@bim-light/core';
import { facetedBrep } from './brep.ts';
import { placement, type IfcContext } from './context.ts';
import { derivedGlobalId } from './guid.ts';
import { material } from './materials.ts';
import { en, str, type Raw } from './step.ts';

const KIND = {
  fascia: { entity: 'IfcCovering', name: 'Čelní prkno', type: 'CLADDING' },
  gutter: { entity: 'IfcPipeSegment', name: 'Okapní žlab', type: 'GUTTER' },
} as const;

/** Profily po hraně střechy (souřadnice v umístění podlaží, `dz` = výška podlaží). */
export function writeEdgeProfiles(
  c: IfcContext,
  m: Model,
  r: Roof,
  place: Raw,
  dz: number,
  mats: Map<Id, Raw>,
): Raw[] {
  const local = (p: { x: number; y: number; z: number }) => ({ x: p.x, y: p.y, z: p.z - dz });
  return roofEdgeSolids(m, r).map((s, i) => {
    const k = KIND[s.profile];
    const brep = facetedBrep(c, { bottom: s.bottom.map(local), top: s.top.map(local) });
    const rep = c.w.add('IfcShapeRepresentation', [c.body, str('Body'), str('Brep'), [brep]]);
    const shape = c.w.add('IfcProductDefinitionShape', [null, null, [rep]]);
    const key = `${r.id}/${s.profile}/${s.plane}/${i}`;
    const e = c.w.add(k.entity, [
      str(derivedGlobalId(key)),
      null,
      str(k.name),
      null,
      str(k.name),
      placement(c, place, { x: 0, y: 0, z: 0 }),
      shape,
      null,
      en(k.type),
    ]);
    c.w.add('IfcRelAssociatesMaterial', [
      str(derivedGlobalId(`${key}/material`)),
      null,
      null,
      null,
      [e],
      material(c, m, mats, s.materialId),
    ]);
    return e;
  });
}
