// Síť vrstvy stropu s otvorem: otvor do L má stěny otočené do otvoru a síť je uzavřená (revize 2026-12-24, RN-98).
import { expect, it } from 'vitest';
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/vec.ts';
import { isClosedMesh, meshVolume } from '../mesh/check.ts';
import { ceilingLayerMesh } from './ceiling-mesh.ts';

const plate = (z: number): Vec3[] => [
  { x: 0, y: 0, z },
  { x: 4000, y: 0, z },
  { x: 4000, y: 3000, z },
  { x: 0, y: 3000, z },
];
/** Otvor do L: těžiště vrcholů leží na druhé straně stěn u vnitřního rohu. */
const L: Vec2[] = [
  { x: 500, y: 500 },
  { x: 2500, y: 500 },
  { x: 2500, y: 800 },
  { x: 800, y: 800 },
  { x: 800, y: 2500 },
  { x: 500, y: 2500 },
];

function mesh(flat: readonly number[]) {
  const index = new Map<string, number>();
  const points: Vec3[] = [];
  const triangles: number[] = [];
  for (let i = 0; i + 2 < flat.length; i += 3) {
    const [x, y, z] = flat.slice(i, i + 3) as [number, number, number];
    const k = [x, y, z].join();
    if (!index.has(k)) index.set(k, points.push({ x, y, z }) - 1);
    triangles.push(index.get(k) as number);
  }
  return { points, triangles, edges: [] };
}

it.each([
  ['proti směru hodin', L],
  ['po směru hodin', [...L].reverse()],
])('revize 2026-12-24 / RN-98: otvor do L ve stropě – uzavřená síť správného objemu, obrys %s', (_, hole) => {
  const m = mesh(ceilingLayerMesh(plate(0), plate(100), [hole]));
  expect(isClosedMesh(m)).toBe(true);
  expect(meshVolume(m)).toBeCloseTo((4000 * 3000 - 2000 * 300 - 300 * 1700) * 100, 0);
});
