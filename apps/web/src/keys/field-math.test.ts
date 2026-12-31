import { describe, expect, it } from 'vitest';
import { startsMath } from './field-math.ts';

const A9 = 'návrhy 12-30 / A9';

describe(A9, () => {
  it(`${A9}: výpočet začíná znaménkem za číslem nebo závorkou, minus na začátku je záporné číslo`, () => {
    for (const [value, typed] of [
      ['1200', '+'],
      ['3000', '/'],
      ['2', '*'],
      ['4600', '-'],
      ['', '('],
      ['', '1200+300'],
    ] as const)
      expect(startsMath(value, typed), `${value}${typed}`).toBe(true);
    for (const [value, typed] of [
      ['', '-'],
      ['', '5'],
      ['12', '5'],
      ['12', ','],
      ['', '-300'],
    ] as const)
      expect(startsMath(value, typed), `${value}${typed}`).toBe(false);
  });
});
