// Prostup pasem v IFC (návrh základů kap. 4, základ 19): IfcOpeningElement s kruhovým nebo obdélníkovým průřezem
// vytaženým napříč pasem (přesah 1 mm za oba líce) a IfcRelVoidsElement k pasu. Těleso pasu zůstává plné.
import { stationAt, type FootingSolved, type SolvedOpening } from '@bim-light/core';
import { placement, type IfcContext } from './context.ts';
import { derivedGlobalId, modelGlobalId } from './guid.ts';
import { en, str, type Raw } from './step.ts';

const OVER = 1;

function body(c: IfcContext, o: SolvedOpening, base: number): Raw {
  const { shape, width, height } = o.opening;
  const profile =
    shape === 'circle'
      ? c.w.add('IfcCircleProfileDef', [en('AREA'), null, null, width / 2])
      : c.w.add('IfcRectangleProfileDef', [en('AREA'), null, null, width, height]);
  const { point, normal, tangent } = stationAt(o.path, o.station);
  const [lo, hi] = o.across;
  const from = lo - OVER;
  const at = c.w.add('IfcCartesianPoint', [
    [point.x + normal.x * from, point.y + normal.y * from, (o.z0 + o.z1) / 2 - base],
  ]);
  const dir = (x: number, y: number) => c.w.add('IfcDirection', [[x, y, 0]]);
  const pos = c.w.add('IfcAxis2Placement3D', [at, dir(normal.x, normal.y), dir(tangent.x, tangent.y)]);
  const up = c.w.add('IfcDirection', [[0, 0, 1]]);
  const solid = c.w.add('IfcExtrudedAreaSolid', [profile, pos, up, hi - lo + 2 * OVER]);
  const rep = c.w.add('IfcShapeRepresentation', [c.body, str('Body'), str('SweptSolid'), [solid]]);
  return c.w.add('IfcProductDefinitionShape', [null, null, [rep]]);
}

/** Zapíše prostupy pasu; `at` = umístění pasu (počátek v jeho základové spáře). */
export function writeFootingOpenings(c: IfcContext, s: FootingSolved, footing: Raw, at: Raw): void {
  for (const o of s.openings) {
    const { id, mark, name } = o.opening;
    const entity = c.w.add('IfcOpeningElement', [
      str(modelGlobalId(id)),
      null,
      str([mark, name].filter(Boolean).join(' ')),
      null,
      null,
      placement(c, at, { x: 0, y: 0, z: 0 }),
      body(c, o, s.range.bottom),
      str(mark),
      en('OPENING'),
    ]);
    c.w.add('IfcRelVoidsElement', [str(derivedGlobalId(`${id}/voids`)), null, null, null, footing, entity]);
  }
}
