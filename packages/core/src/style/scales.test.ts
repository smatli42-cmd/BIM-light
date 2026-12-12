import { describe, expect, it } from 'vitest';
import { parseScale, scaleChoices } from './scales.ts';

describe('měřítka v nabídce (připomínka uživatele 2026-12-12)', () => {
  it('připomínka 2026-12-12: nabídka má 1:1, 1:2, 1:5, 1:10, 1:25 a přidá vlastní měřítko pohledu', () => {
    expect(scaleChoices(50)).toEqual([1, 2, 5, 10, 20, 25, 50, 100, 200, 500]);
    expect(scaleChoices(75)).toEqual([1, 2, 5, 10, 20, 25, 50, 75, 100, 200, 500]);
  });

  it('připomínka 2026-12-12: vlastní měřítko 1 : N jen celé číslo 1 … 10 000', () => {
    expect(['15', '1:75', ' 1 : 10 '].map(parseScale)).toEqual([15, 75, 10]);
    expect(['0', '2,5', '-5', 'abc', '20000', ''].map(parseScale)).toEqual([
      null,
      null,
      null,
      null,
      null,
      null,
    ]);
  });
});
