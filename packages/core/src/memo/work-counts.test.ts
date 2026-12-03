import { describe, expect, it } from 'vitest';
import { countWork, workCounts, workSince } from './work-counts.ts';

describe('počítadla práce pro hlídané testy výkonu', () => {
  it('revize 45-2: rozdíl počítadel ukáže jen práci od zvoleného okamžiku', () => {
    countWork('preview');
    const before = workCounts();
    countWork('wallGeometry');
    countWork('wallGeometry');
    expect(workSince(before)).toMatchObject({ wallGeometry: 2, preview: 0, dimensionLayout: 0 });
    // Vrácený stav je kopie: další práce ho nezmění.
    expect(before.wallGeometry + 2).toBe(workCounts().wallGeometry);
  });
});
