// Podbití přesahu střechy v IFC (pokyn uživatele 2026-12-01, návrh P2): IfcCovering CEILING jako část
// střechy (IfcRelAggregates s rovinami), tělo IfcFacetedBrep, materiál podbití. Okap a štít zvlášť.
import { roofSoffits, type Id, type Model, type Roof } from '@bim-light/core';
import { facetedBrep } from './brep.ts';
import { placement, type IfcContext } from './context.ts';
import { derivedGlobalId } from './guid.ts';
import { material } from './materials.ts';
import { en, str, type Raw } from './step.ts';

const NAME = { eave: 'Podbití okapu', gable: 'Podbití štítu' } as const;

/** Podbití střechy jako IfcCovering (souřadnice v umístění podlaží, `dz` = výška podlaží). */
export function writeSoffits(
  c: IfcContext,
  m: Model,
  r: Roof,
  place: Raw,
  dz: number,
  mats: Map<Id, Raw>,
): Raw[] {
  const local = (p: { x: number; y: number; z: number }) => ({ x: p.x, y: p.y, z: p.z - dz });
  return roofSoffits(m, r).map((s, i) => {
    const brep = facetedBrep(c, { bottom: s.bottom.map(local), top: s.top.map(local) });
    const rep = c.w.add('IfcShapeRepresentation', [c.body, str('Body'), str('Brep'), [brep]]);
    const shape = c.w.add('IfcProductDefinitionShape', [null, null, [rep]]);
    const key = `${r.id}/soffit/${s.plane}/${s.soffit}/${i}`;
    const e = c.w.add('IfcCovering', [
      str(derivedGlobalId(key)),
      null,
      str(NAME[s.soffit]),
      null,
      str(NAME[s.soffit]),
      placement(c, place, { x: 0, y: 0, z: 0 }),
      shape,
      null,
      en('CEILING'),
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
