import { describe, expect, it } from 'vitest';
import { MIN_PERIOD_PX, polylineLength, screenDash } from './line-dash.ts';

const line = (len: number) => [
  { x: 0, y: 0 },
  { x: len, y: 0 },
];
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);

describe('oprava 2026-12-01: čárkování se mění s měřítkem (katalog-typu-car)', () => {
  it('základ 29: stejná čára na papíře v 1:50 a 1:200 má na obrazovce stejné čárky (při stejném papíru na obrazovce)', () => {
    // 100 mm na papíře; obrazovka ukazuje papír 1:1 (px na mm papíru = 3,78) v obou měřítkách.
    const pxPaper = 96 / 25.4;
    const a = screenDash('dashed', line(5000), false, 50, pxPaper / 50);
    const b = screenDash('dashed', line(20000), false, 200, pxPaper / 200);
    expect(a.length).toBe(2);
    a.forEach((v, i) => expect(v).toBeCloseTo(b[i] as number, 9));
  });

  it('Revit Line Patterns: při stejném zoomu je čárka v 1:50 v modelu 4× kratší než v 1:200', () => {
    const s = 0.1; // px na mm modelu
    const d50 = screenDash('dashed', line(50000), false, 50, s);
    const d200 = screenDash('dashed', line(50000), false, 200, s);
    expect(sum(d200) / sum(d50)).toBeCloseTo(4, 1);
  });

  it('katalog-typu-car: při velkém oddálení vzor nespadne pod nejmenší délku (čára nezšedne)', () => {
    const d = screenDash('dashed', line(100000), false, 100, 0.0005);
    expect(sum(d)).toBeCloseTo(MIN_PERIOD_PX, 6);
  });

  it('katalog-typu-car: plná čára a uzavřený obrys (délka i se spojnicí na začátek)', () => {
    expect(screenDash('solid', line(5000), false, 100, 1)).toEqual([]);
    const sq = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
      { x: 0, y: 10 },
    ];
    expect(polylineLength(sq, true)).toBe(40);
    expect(polylineLength(sq, false)).toBe(30);
  });
});
