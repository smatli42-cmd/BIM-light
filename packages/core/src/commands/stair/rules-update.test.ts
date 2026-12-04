// Úprava pravidel schodiště (fronta 24-3): stairRules.update odmítne meze, které si odporují.
import { describe, expect, it } from 'vitest';
import { must, start } from '../../ai/scenario-helpers.ts';

describe('fronta 24-3: stairRules.update – meze si nesmí odporovat', () => {
  it('fronta 24-3: nejmenší krok nad největším, cíl mimo rozmezí a stupňů min > max se odmítnou', () => {
    const { ai, storeyId } = start();
    // Sady pravidel se do projektu zkopírují s prvním schodištěm.
    ai.call('stair.createPreset', { storeyId, shape: 'straight', origin: { x: 0, y: 0 }, height: 3000 });
    const rd = must(
      ai.call<{ id: string; key: string }[]>('stairRules.list').find((r) => r.key === 'csn-rd'),
    );
    expect(() => ai.call('stairRules.update', { rulesId: rd.id, stepMin: 700 })).toThrow(/krok/);
    expect(() => ai.call('stairRules.update', { rulesId: rd.id, stepTarget: 500 })).toThrow(/krok/);
    expect(() => ai.call('stairRules.update', { rulesId: rd.id, risersMin: 20 })).toThrow(/stupňů/);
    expect(() => ai.call('stairRules.update', { rulesId: rd.id, slopeMax: 95 })).toThrow(/sklon/);
    ai.call('stairRules.update', { rulesId: rd.id, stepMin: 610, stepTarget: 620 });
    const after = must(
      ai.call<{ id: string; stepMin: number }[]>('stairRules.list').find((r) => r.id === rd.id),
    );
    expect(after.stepMin).toBe(610);
  });
});
