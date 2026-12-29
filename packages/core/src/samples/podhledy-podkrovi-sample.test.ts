// Ukázka podkroví (návrh podhledů P10): tři pokoje, tři způsoby, míry z makety.
import { describe, expect, it } from 'vitest';
import { atticPath, atticSizes, ceilingIssues, solvedCeilings } from '../ceiling/index.ts';
import { sequentialIds } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { buildSample } from './build.ts';
import { CEILING_ATTIC } from './scenes-podhledy-podkrovi.ts';

describe('navrh-podhledy P10: ukázka podkroví', () => {
  it('navrh-podhledy P10: pokoje mají kolínko 900 a předstěnu 1403, kontrola hlásí jen výšku', () => {
    const m = buildSample(CEILING_ATTIC, sequentialIds());
    const list = solvedCeilings(m);
    expect(list.map((s) => atticPath(m, s.ceiling.id))).toEqual(['rafters', 'collar', 'front']);
    const knees = list.map((s) => atticSizes(m, s).kneeHeight?.map(Math.round));
    expect(knees).toEqual([
      [900, 900],
      [900, 900],
      [1403, 1403],
    ]);
    const joints = list.map((s) => atticSizes(m, s).joints.flat);
    expect(joints.map((v) => Math.round(v))).toEqual([0, 8000, 8000]);
    const kinds = list.flatMap((s) => ceilingIssues(m, s)).map((i) => i.kind);
    expect(new Set(kinds)).toEqual(new Set(['low']));
    expect(checkIntegrity(m)).toEqual([]);
  });
});
