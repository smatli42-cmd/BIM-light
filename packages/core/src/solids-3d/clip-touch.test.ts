// Řez přesně v líci tělesa (revize 2026-12-24 RN-60).
import { expect, it } from 'vitest';
import { cutSolids } from './clip-plane.ts';
import { clipSolids } from './clip.ts';
import type { Solid } from './solids.ts';

/** Kvádr 100 × 100 × 750 jako obecné těleso (síť). */
function block(): Solid {
  const [a, h] = [100, 750];
  const v = (i: number) => [i & 1 ? a : 0, i & 2 ? a : 0, i & 4 ? h : 0];
  const quads = [
    [0, 2, 3, 1],
    [4, 5, 7, 6],
    [0, 1, 5, 4],
    [2, 6, 7, 3],
    [0, 4, 6, 2],
    [1, 3, 7, 5],
  ] as const;
  const mesh = quads.flatMap(([p, q, r, s]) => [p, q, r, p, r, s].flatMap(v));
  return {
    elementId: 'x' as Solid['elementId'],
    materialId: null,
    color: '#fff',
    opacity: 1,
    slabs: [],
    mesh,
  };
}

it('STAV-3d (revize 2026-12-24): řez přesně ve výšce desky nenechá z tělesa pod ním plochý list', () => {
  const up = { origin: { x: 0, y: 0, z: 750 }, normal: { x: 0, y: 0, z: 1 } };
  expect(cutSolids([block()], up)).toEqual([]);
  const side = { origin: { x: 100, y: 0, z: 0 }, normal: { x: 1, y: 0, z: 0 } };
  expect(cutSolids([block()], side)).toEqual([]);
  const box = { min: { x: -500, y: -500, z: 750 }, max: { x: 500, y: 500, z: 2000 } };
  expect(clipSolids([block()], box)).toEqual([]);
  // Líc na zachované straně řez nezmění.
  const keep = { ...up, normal: { x: 0, y: 0, z: -1 } };
  expect(cutSolids([block()], keep)).toHaveLength(1);
});
