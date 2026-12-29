// Obrys dílce po změně rozměru (docs/revize/2026-12-29-zastarale-vysledky.md): obal obrysu = rozměr dílce.
import { describe, expect, it } from 'vitest';
import { contourBox, ringPolygon, selfCrossAt } from '../profile/contour.ts';
import type { Contour } from '../profile/types.ts';
import { fitContour } from './board-outline.ts';

const N = 'STAV-nabytek-atyp / A3b obrys po změně rozměru';
const ring = (points: [number, number][], bulges = points.map(() => 0)): Contour => ({
  points: points.map(([x, y]) => ({ x, y })),
  bulges,
});
const size = (c: Contour) => {
  const k = contourBox(c);
  return [k.x0, k.y0, k.x1, k.y1].map((v) => Math.round(v * 100) / 100 + 0);
};

describe(N, () => {
  it(`${N}: běžné protažení posune jen vzdálenější body, náběh rohu zůstane`, () => {
    const c = fitContour(
      ring([
        [0, 0],
        [1000, 0],
        [1000, 500],
        [900, 600],
        [0, 600],
      ]),
      1200,
      600,
    );
    expect(c.points.map((p) => p.x)).toEqual([0, 1200, 1200, 1100, 0]);
  });

  it(`${N}: zmenšení, které by body přehodilo přes sebe, obrys zmenší poměrně`, () => {
    const deep = ring([
      [2800, 0],
      [4210, 250],
      [4200, 1450],
      [3600, 1450],
      [0, 900],
      [1810, 900],
    ]);
    const c = fitContour(deep, 4210, 400);
    expect(size(c)).toEqual([0, 0, 4210, 400]);
    expect(selfCrossAt(ringPolygon(c))).toBeNull();
  });

  it(`${N}: půlkruhový konec se s hloubkou zmenší a délka desky zůstane`, () => {
    const round = ring(
      [
        [350, 0],
        [2350, 0],
        [2350, 700],
        [350, 700],
      ],
      [0, 0, 0, 1],
    );
    expect(size(fitContour(round, 2350, 400))).toEqual([0, 0, 2350, 400]);
  });
});
