// Rozklad desky s výřezy na konvexní kusy: plocha kusů = plocha desky bez výřezů (revize 2026-12-24, RN-97).
import { expect, it } from 'vitest';
import { difference } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import { polyArea } from '../stair/polyline.ts';
import { isConvex, platePieces } from './plate.ts';

const circle = (x: number, y: number, r: number, n = 32): Vec2[] =>
  Array.from({ length: n }, (_, i) => ({
    x: x + r * Math.cos((2 * Math.PI * i) / n),
    y: y + r * Math.sin((2 * Math.PI * i) / n),
  }));
const box = (x: number, y: number, dx: number, dy: number): Vec2[] => [
  { x, y },
  { x: x + dx, y },
  { x: x + dx, y: y + dy },
  { x, y: y + dy },
];

const sink = (x: number, y: number): Vec2[] =>
  [
    [-180, -43.33],
    [-90, -130],
    [90, -130],
    [180, -43.33],
    [180, 43.33],
    [90, 130],
    [-90, 130],
    [-180, 43.33],
  ].map(([u, v]) => ({ x: x + (u as number), y: y + (v as number) }));

it('revize 2026-12-24 / RN-97: kulatý otvor vedle dřezu zůstane celý v každé poloze desky', () => {
  for (const [x, y] of [
    [600, 2300],
    [0, 0],
    [1234.5, -871.3],
  ] as const) {
    const plate = [{ outer: box(x, y, 1200, 620), holes: [] }];
    const holes = [circle(x + 100, y + 565, 30), sink(x + 800, y + 450)];
    const want = difference(plate, holes).reduce(
      (s, p) => s + polyArea(p.outer) - p.holes.reduce((h, q) => h + polyArea(q), 0),
      0,
    );
    const parts = platePieces(plate, holes);
    expect(parts.every(isConvex)).toBe(true);
    expect(parts.reduce((s, p) => s + polyArea(p), 0)).toBeCloseTo(want, 1);
  }
});
