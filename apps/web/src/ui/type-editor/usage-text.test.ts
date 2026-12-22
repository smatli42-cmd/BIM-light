import type { Model } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { dormerMarks } from './usage-text.ts';

const model = {
  dormerTypes: {
    a: { mark: 'V1', frontWallTypeId: 'w1', cheekWallTypeId: 'w1', roofTypeId: 'r1' },
    b: { mark: 'V2', frontWallTypeId: 'w2', cheekWallTypeId: 'w1', roofTypeId: null },
  },
} as unknown as Model;
const P = 'fronta-nalezu 23-4';

describe(P, () => {
  it(`${P}: typ stěny i střechy vyjmenuje typy vikýře, které ho drží`, () => {
    expect(dormerMarks(model, 'w1')).toEqual(['V1', 'V2']);
    expect(dormerMarks(model, 'r1')).toEqual(['V1']);
    expect(dormerMarks(model, 'w9')).toEqual([]);
  });
});
