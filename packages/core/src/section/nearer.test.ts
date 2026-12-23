// Revize 2026-12-24 (RD-14): prvek, který v části výkresu vůbec není (oblouková stěna končí), má tam hloubku Infinity.
import { describe, expect, it } from 'vitest';
import { rect, type PlanePolygon } from '../covering/polygon.ts';
import { nearerRings } from './nearer.ts';

const P = 'revize 2026-12-24 / RD-14';
const shape = (x0: number, x1: number): PlanePolygon[] => [{ outer: rect(x0, 0, x1, 100), holes: [] }];

describe(`${P}: co zakryje pohledovou plochu`, () => {
  it.each([
    ['vpravo', (u: number) => (u > 50 ? Infinity : 0)],
    ['vlevo', (u: number) => (u < 50 ? Infinity : 0)],
  ])(`${P}: prvek, který %s už není, nedá bod bez číselné polohy`, (_side, front) => {
    const roof = { depth: 1000, shapes: shape(0, 100), at: () => 1000 };
    const wall = { depth: 0, shapes: shape(0, 100), front };
    const rings = nearerRings<{ depth: number; shapes: PlanePolygon[] }>(roof, [roof, wall]);
    expect(rings).toHaveLength(1);
    for (const p of rings.flat()) expect([Number.isFinite(p.x), Number.isFinite(p.y)]).toEqual([true, true]);
  });
});
