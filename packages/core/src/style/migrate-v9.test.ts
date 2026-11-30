import { describe, expect, it } from 'vitest';
import { displayV9toV10, projectV54toV55 } from './migrate-v9.ts';
import { PAPER_SIZES } from './presets/defaults.ts';

describe('pokyn uživatele 2026-11-30 / písmo 1 mm nad kótou', () => {
  it('výchozí mezera čísla nad kótovací čarou je 1 mm', () => {
    expect(PAPER_SIZES.dimensionTextGap).toBe(1);
  });
  it('migrace zobrazení 9 → 10 změní dosavadní výchozí 0,8 na 1', () => {
    const out = displayV9toV10({ paperSizes: { dimensionText: 2.5, dimensionTextGap: 0.8 } });
    expect(out['paperSizes']).toEqual({ dimensionText: 2.5, dimensionTextGap: 1 });
  });
  it('vlastní hodnota uživatele zůstane', () => {
    const data = { paperSizes: { dimensionTextGap: 1.5 } };
    expect(displayV9toV10(data)).toBe(data);
  });
  it('projekt 54 → 55 migruje zobrazení a nastaví jeho verzi 10', () => {
    const out = projectV54toV55({ display: { schemaVersion: 9, paperSizes: { dimensionTextGap: 0.8 } } });
    expect(out['display']).toEqual({ schemaVersion: 10, paperSizes: { dimensionTextGap: 1 } });
  });
});
