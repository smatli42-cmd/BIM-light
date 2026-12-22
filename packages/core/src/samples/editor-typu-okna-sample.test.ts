import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { windowTypeInstanceIds } from '../window/describe.ts';
import { buildSample, findSample, type Sample } from './index.ts';

const P = 'maketa editoru typů / ukázka editor-typu-okna';

describe(P, () => {
  const m = buildSample(findSample('editor-typu-okna') as Sample, sequentialIds());
  const count = (mark: string) => {
    const t = Object.values(m.windowTypes).find((x) => x.mark === mark);
    return t ? windowTypeInstanceIds(m, t.id).length : null;
  };

  it(`${P}: typy a počty kusů jako v maketě (použité vícekrát, nepoužité, dveře, střešní)`, () => {
    const marks = [...Array(11).keys()]
      .map((i) => `O${i + 1}`)
      .concat([1, 2, 3, 4, 5, 6, 7].map((i) => `D${i}`));
    expect(Object.fromEntries(marks.map((k) => [k, count(k)]))).toEqual({
      ...{ O1: 4, O2: 6, O3: 2, O4: 1, O5: 0, O6: 2, O7: 1, O8: 0, O9: 3, O10: 1, O11: 0 },
      ...{ D1: 1, D2: 7, D3: 2, D4: 1, D5: 1, D6: 2, D7: 1 },
    });
  });
});
