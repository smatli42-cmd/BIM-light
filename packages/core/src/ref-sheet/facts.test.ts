// Fakta výkresu PDF (navrh-pdf-podklad 5 / PM3): řady shodných obrysů.
import { describe, expect, it } from 'vitest';
import { findRows } from './facts.ts';
import type { RefOutline } from './outlines.ts';

const P = 'navrh-pdf-podklad 5 / PM3';
/** Obdélník šířky w (mm papíru) na x, výška 1,6; obal a plocha jako u obrysu lamely. */
const slat = (id: number, x: number, w: number): RefOutline => ({
  id,
  ring: { points: [], bulges: [] },
  holes: [],
  area: w * 1.6,
  box: { x0: x, y0: 0, x1: x + w, y1: 1.6 },
  src: [],
});

describe(`${P}: findRows`, () => {
  it(`${P}: lamely s šířkou na hraně zaokrouhlení zůstanou v jedné řadě`, () => {
    // 0,695 a 0,705 při toleranci 0,05 padnou do různých buněk zaokrouhlení po 0,2 (hrana 0,7), ale jsou shodné.
    const ws = [0.695, 0.705, 0.7, 0.705, 0.695];
    const rows = findRows(
      ws.map((w, i) => slat(i + 1, i * 3.2, w)),
      25,
      0.05,
    );
    expect(rows.map((r) => [r.count, r.pitch])).toEqual([[5, 80]]);
  });
});
