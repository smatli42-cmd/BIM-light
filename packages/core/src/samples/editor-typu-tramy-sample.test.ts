import { describe, expect, it } from 'vitest';
import { beamTypeUsage } from '../beam/queries.ts';
import { sequentialIds } from '../ids/index.ts';
import { railingTypeUsage } from '../railing/library.ts';
import { buildSample, findSample, type Sample } from './index.ts';

const P = 'maketa-editor-typu-ostatni 2.4, 2.5 / ukázka editor-typu-tramy';

describe(P, () => {
  const m = buildSample(findSample('editor-typu-tramy') as Sample, sequentialIds());
  const used = (list: Record<string, { id: string; mark: string }>, n: (id: string) => number) =>
    Object.fromEntries(Object.values(list).map((t) => [t.mark, n(t.id)]));

  it(`${P}: typy trámů a zábradlí ze seznamů makety, použité i nepoužité`, () => {
    const beams = used(m.beamTypes, (id) => beamTypeUsage(m, id));
    expect(Object.keys(beams)).toHaveLength(10);
    expect(beams).toMatchObject({ T2: 0, T8: 5, T9: 2, T10: 1 });
    for (const mark of ['T1', 'T3', 'T4', 'T5', 'T6']) expect(beams[mark]).toBeGreaterThan(0);
    expect(used(m.railingTypes, (id) => railingTypeUsage(m, id))).toEqual({ Z1: 4, Z2: 0, Z3: 1 });
  });
});
