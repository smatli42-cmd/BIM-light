// Povrch a objem složeného tělesa (docs/STAV-calouneni.md 10).
import { describe, expect, it } from 'vitest';
import { rect } from '../covering/polygon.ts';
import { prism } from '../stair/prism.ts';
import { facesMesh } from './crease.ts';
import { exposedArea, filledVolume } from './exposed.ts';

const P = 'STAV-calouneni 10';
const box = (x: number, y: number, z: number, dx: number, dy: number, dz: number) => {
  const ring = rect(x, y, x + dx, y + dy);
  return facesMesh(
    prism(
      ring.map((p) => ({ ...p, z })),
      ring.map((p) => ({ ...p, z: z + dz })),
    ),
  );
};
const all = () => false;

describe(`${P}: povrch a objem dílů dohromady`, () => {
  it(`${P}: samotný, dotýkající se a překrytý díl`, () => {
    const a = box(0, 0, 0, 100, 100, 100);
    expect(exposedArea([a], [], all)).toBeCloseTo(60_000, 3);
    expect(exposedArea([a, box(100, 0, 0, 100, 100, 100)], [], all)).toBeCloseTo(100_000, 0);
    const over = [a, box(50, 0, 0, 100, 100, 100)];
    expect(exposedArea(over, [], all) / 80_000).toBeCloseTo(1, 2);
    expect(filledVolume(over, []) / 1_500_000).toBeCloseTo(1, 2);
    expect(exposedArea([a, a], [], all)).toBeCloseTo(60_000, 0);
    expect(filledVolume([a, box(20, 20, 20, 30, 30, 30)], [])).toBeCloseTo(1_000_000, 0);
  });

  it(`${P}: tvrdé těleso zakryje povrch a z objemu se odečte, jen když je uvnitř`, () => {
    const a = box(0, 0, 0, 100, 100, 100);
    const beside = box(100, 25, 25, 50, 50, 50);
    expect(exposedArea([a], [beside], all) / 57_500).toBeCloseTo(1, 2);
    expect(filledVolume([a], [beside])).toBeCloseTo(1_000_000, 0);
    const core = box(40, 40, 40, 20, 20, 20);
    expect(exposedArea([a], [core], all)).toBeCloseTo(60_000, 0);
    expect(filledVolume([a], [core])).toBeCloseTo(992_000, 0);
  });

  it(`${P}: plocha na desce se vynechá`, () => {
    const a = box(0, 0, 0, 100, 100, 100);
    expect(exposedArea([a], [], (p, n) => n.y < -0.99 && p.y < 0.5)).toBeCloseTo(50_000, 3);
  });
});
