import { describe, expect, it } from 'vitest';
import { calcNumber } from './calc.ts';

const A9 = 'návrhy 12-30 / A9';

describe(A9, () => {
  it(`${A9}: součet, dělení, závorky a desetinná čárka`, () => {
    expect(['1200+300', '3000/4', '2*(600+18)', '2,5*1000'].map(calcNumber)).toEqual([1500, 750, 1236, 2500]);
    expect(['1 200 + 300', '2×5', '10÷4', '0,1+0,2', '2+3*4', '100-(20-5)'].map(calcNumber)).toEqual([
      1500, 10, 2.5, 0.3, 14, 85,
    ]);
  });

  it(`${A9}: odčítání jde zleva, samotné minus je záporné číslo`, () => {
    expect(['4600-300-300', '-300', '−300', '-300+100', '5*-2'].map(calcNumber)).toEqual([
      4000, -300, -300, -200, -10,
    ]);
  });

  it(`${A9}: dělení nulou, nedopsaný výraz a text nejsou číslo`, () => {
    for (const t of ['10/0', '0/0', '5+', 'abc', '', '(5', '5)', '2(3)', '1,2,3', '*5', '5 mm', '1+a'])
      expect(calcNumber(t), t).toBeNaN();
  });
});
