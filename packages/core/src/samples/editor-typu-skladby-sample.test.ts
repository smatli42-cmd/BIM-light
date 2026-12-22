import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { roofTypeUsage } from '../roof/queries.ts';
import { slabTypeUsage } from '../slab/queries.ts';
import { wallTypeUsage } from '../wall-type/usage.ts';
import { buildSample, findSample, type Sample } from './index.ts';

const P = 'maketa-editor-typu-ostatni / ukázka editor-typu-skladby';

describe(P, () => {
  const m = buildSample(findSample('editor-typu-skladby') as Sample, sequentialIds());

  it(`${P}: typy stěn, desek a střech ze seznamů makety, použité i nepoužité`, () => {
    const used = (list: Record<string, { id: string; mark: string }>, n: (id: string) => number) =>
      Object.fromEntries(Object.values(list).map((t) => [t.mark, n(t.id)]));
    expect(used(m.wallTypes, (id) => wallTypeUsage(m, id))).toEqual({
      ...{ S1: 8, S2: 0, S3: 1, S4: 1, S5: 2, S6: 1, S7: 1 },
    });
    expect(used(m.slabTypes, (id) => slabTypeUsage(m, id))).toEqual({
      ...{ D1: 1, D2: 1, P1: 3, P2: 2, P3: 0, SP1: 0, PS1: 1, PS3: 0, PS6: 0 },
    });
    expect(used(m.roofTypes, (id) => roofTypeUsage(m, id))).toEqual({ R1: 1, R2: 0, R3: 0 });
  });
});
