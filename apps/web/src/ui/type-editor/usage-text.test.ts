import type { Model } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { roofDeleteReason, roofUsageText, wallUsageText } from './usage-text.ts';

const model = {
  dormerTypes: {
    a: { mark: 'V1', frontWallTypeId: 'w1', cheekWallTypeId: 'w1', roofTypeId: 'r1' },
    b: { mark: 'V2', frontWallTypeId: 'w2', cheekWallTypeId: 'w1', roofTypeId: null },
  },
} as unknown as Model;
const P = 'fronta-nalezu 23-4';

describe(P, () => {
  it(`${P}: použití vypíše typy vikýře zvlášť, nepočítá je mezi stěny a střechy`, () => {
    expect(wallUsageText(model, 'w1', 5)).toBe('Použití: 3 stěn, typy vikýře: V1, V2');
    expect(wallUsageText(model, 'w9', 4)).toBe('Použití: 4 stěn');
    expect(roofUsageText(model, 'r1', 1)).toBe('Použití: 0 střech, typy vikýře: V1');
  });

  it(`${P}: důvod zakázaného Smazat jmenuje, kdo typ střechy drží`, () => {
    expect(roofDeleteReason(model, 'r1', 1)).toBe('Typ používají typy vikýře V1 – nejdřív jim dej jiný typ');
    expect(roofDeleteReason(model, 'r1', 3)).toBe(
      'Typ používají střechy a typy vikýře V1 – nejdřív jim dej jiný typ',
    );
    expect(roofDeleteReason(model, 'r9', 2)).toBe('Typ používají střechy – nejdřív jim dej jiný typ');
  });
});
