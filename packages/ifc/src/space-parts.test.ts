// Místnost pod stropem, který kryje jen její část (zkouška podkroví 31. 12. 2026): tělo i objem v IFC jdou po částech.
import { expect, it } from 'vitest';
import * as WebIFC from 'web-ifc';
import { box, flat } from '../../core/src/ceiling/testing.ts';
import { slabLevels } from '../../core/src/slab/geometry.ts';
import type { Slab } from '../../core/src/slab/types.ts';
import { exportIfcReport } from './export.ts';
import { ifcReader, stepProblems } from './testing.ts';

it('zkouska-podkrovi 31. 12. 2026 / objem místnosti 7: IFC má stejný objem a výšky jako program', async () => {
  const read = await ifcReader();
  const { f, roomId } = flat(false);
  const typeId = Object.values(f.model.slabTypes).find((t) => t.loadBearing)?.id;
  const [id = ''] = f.run('slab.create', {
    ...{ storeyId: f.storeyId, typeId, outline: box(-300, -300, 2400, 5300) },
  });
  const l = slabLevels(f.model, f.model.elements[id] as Slab);
  f.run('slab.update', { slabIds: [id], topOffset: 2500 + l.top - l.bottom });
  const { text } = exportIfcReport(f.model);
  expect(stepProblems(text)).toEqual([]);
  const ifc = read(text);
  const [space] = ifc.lines(WebIFC.IFCSPACE);
  expect(roomId).toBeTruthy();
  // 2,4 × 5 × 2,5 + 4,8 × 5 × 3,0
  expect(ifc.body(Number(space?.expressID)).volume / 1e9).toBeCloseTo(102, 3);
  expect(text).toContain("'NetVolume',$,$,102.");
  expect(text).toContain("'FinishCeilingHeight',$,$,2500.");
});
