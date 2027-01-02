// Revize 2026-12-24 (RD-14): prvek, který v části výkresu vůbec není (oblouková stěna končí), má tam hloubku Infinity.
import { describe, expect, it } from 'vitest';
import { difference, planePolygon, polygonsArea, rect, type PlanePolygon } from '../covering/polygon.ts';
import { bodyDepth } from './body-depth.ts';
import { frontDepth } from './front.ts';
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

it('chyba z praxe 2026-12-30: pás střechy daleko za řezem nezakryje výplň příčky, která je před ním', () => {
  const box = (x0: number, x1: number, d: number) => [
    { x: x0, y: 0, d },
    { x: x1, y: 0, d },
    { x: x1, y: 100, d },
    { x: x0, y: 100, d },
  ];
  const ring = (x0: number, x1: number) => planePolygon(box(x0, x1, 0).map(({ x, y }) => ({ x, y })));
  const wall = { depth: 1000, shapes: ring(0, 200), front: () => 1000 };
  // Jedna rovina střechy: u řezu jen do x = 50, zbytek za otvorem vikýře 15 m daleko.
  const roof = { depth: 0, shapes: ring(0, 200), body: bodyDepth([box(0, 50, 0), box(50, 200, 15000)]) };
  const area = (p: typeof wall | typeof roof, q: typeof wall | typeof roof) =>
    polygonsArea(difference(p.shapes, nearerRings(p, [p, q])));
  expect(area(wall, roof)).toBeCloseTo(150 * 100, -1);
  expect(area(roof, wall)).toBeCloseTo(50 * 100, -1);
});

it('RP3112-1 / průnik ploch: prvek v zářezu desky tvaru U zakryje dno zářezu, i když je za její přední hranou', () => {
  // Přední hrana v hloubce 0, dno zářezu (u 30 až 70) v hloubce 1500; všechny rohy půdorysu dají hloubku 0.
  const u = [
    ...[[0, 0], [30, 0], [30, 1500], [70, 1500], [70, 0], [100, 0], [100, 2000], [0, 2000]], // prettier-ignore
  ].map(([x, d]) => ({ u: x as number, d: d as number }));
  const slab = { depth: 0, shapes: shape(0, 100), front: frontDepth([u]) };
  const beam = { depth: 500, shapes: shape(40, 60), at: () => 500 };
  expect(slab.front.breaks).toBeUndefined();
  const left = polygonsArea(
    difference(slab.shapes, nearerRings<Omit<typeof slab, 'front'>>(slab, [slab, beam])),
  );
  expect(left).toBeCloseTo(80 * 100, 0);
});
