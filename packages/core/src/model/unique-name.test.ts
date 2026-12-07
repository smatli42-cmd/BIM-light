// Volné jméno (fronta-nalezu R1207-6; Revit / Archicad: číslo v závorce za jménem).
import { describe, expect, it } from 'vitest';
import { uniqueName } from './unique-name.ts';

describe('fronta-nalezu R1207-6: uniqueName', () => {
  it('R1207-6: volné jméno zůstane, obsazené dostane (2), (3)…', () => {
    expect(uniqueName(['A'], 'B')).toBe('B');
    expect(uniqueName(['A', 'A (2)'], 'A')).toBe('A (3)');
  });

  it('R1207-6: vlastní tvar čísla (materiál „X (kopie)“, „X (kopie 2)“)', () => {
    const kopie = (i: number) => `X (kopie ${i})`;
    expect(uniqueName(['X'], 'X (kopie)', kopie)).toBe('X (kopie)');
    expect(uniqueName(['X (kopie)'], 'X (kopie)', kopie)).toBe('X (kopie 2)');
  });
});
