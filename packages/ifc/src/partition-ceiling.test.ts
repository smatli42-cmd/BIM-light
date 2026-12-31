// Příčka, která sahá do stropu podkroví, má výřez i v IFC (nález z praxe 31. 12. 2026).
import { beforeAll, describe, expect, it } from 'vitest';
import * as WebIFC from 'web-ifc';
import { computeSchedule } from '../../core/src/schedule/compute.ts';
import { SLABS_SCHEDULE } from '../../core/src/schedule/defaults.ts';
import { partitionCeiling, type CeilingCase } from '../../core/src/testing/partition-ceiling.ts';
import { exportIfcReport } from './export.ts';
import { ifcReader, stepProblems } from './testing.ts';

let read: Awaited<ReturnType<typeof ifcReader>>;
beforeAll(async () => {
  read = await ifcReader();
});

const CASES: readonly CeilingCase[] = ['plain', 'joined', 'box'];

describe('nález z praxe 31. 12. / příčka ve stropu v IFC', () => {
  it.each(CASES)('5: těleso stropu má stejný objem jako ve výkazu (%s)', (how) => {
    for (const height of [undefined, null] as const) {
      const s = partitionCeiling(how, height);
      const { text, skipped } = exportIfcReport(s.f.model);
      expect(skipped).toEqual([]);
      expect(stepProblems(text)).toEqual([]);
      const ifc = read(text);
      const line = ifc.lines(WebIFC.IFCSLAB).find((l) => l.GlobalId?.value === s.slabId);
      const row = computeSchedule(s.f.model, SLABS_SCHEDULE).rows.find((r) => r.kind === 'item');
      expect(ifc.body(Number(line?.expressID)).volume / 1e9).toBeCloseTo(Number(row?.cells.volume), 2);
    }
  });
});
