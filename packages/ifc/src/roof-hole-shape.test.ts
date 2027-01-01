// Nález ze skutečného projektu (vydání 5, bod 6b): výřez ve střeše ve tvaru T má i v IFC přesný obrys, ne obal.
import { expect, it } from 'vitest';
import * as WebIFC from 'web-ifc';
import { fixture } from '../../core/src/testing/fixture.ts';
import { exportIfc } from './export.ts';
import { derivedGlobalId } from './guid.ts';
import { ifcReader, stepProblems } from './testing.ts';

const T = [
  [4000, 1500],
  [7000, 1500],
  [7000, 2300],
  [6000, 2300],
  [6000, 3500],
  [5000, 3500],
  [5000, 2300],
  [4000, 2300],
].map(([x, y]) => ({ x, y }));

async function planeVolume(hole: boolean) {
  const f = fixture();
  const [roofId = ''] = f.run('roof.create', {
    ...{ storeyId: f.storeyId, typeId: 'roof-type-tiles-240', shape: 'gable', slope: 30, refOffset: 0 },
    ...{ rect: { a: { x: 0, y: 0 }, b: { x: 12000, y: 9000 } }, overhang: 0 },
  });
  if (hole) f.run('slabOpening.create', { storeyId: f.storeyId, slabIds: [roofId], outline: T });
  const text = exportIfc(f.model);
  expect(stepProblems(text)).toEqual([]);
  const ifc = (await ifcReader())(text);
  const line = ifc.byGlobalId(WebIFC.IFCSLAB).get(derivedGlobalId(`${roofId}/plane/0`));
  return ifc.body(Number(line?.expressID)).volume / 1e9;
}

it('nálezy z praxe 1. 1. 2027 / 6b: výřez T ubere z IFC přesně svůj obrys (3,6 m² × svislá tloušťka)', async () => {
  const gone = (await planeVolume(false)) - (await planeVolume(true));
  expect(gone).toBeCloseTo((3.6 * 0.325) / Math.cos(Math.PI / 6), 2);
});
