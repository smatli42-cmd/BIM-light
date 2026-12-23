// Konvexní obal bodů se zaokrouhlovací chybou (docs/STAV-calouneni.md 11: zaoblený obrys ztrácel v náhledu roh).
import { describe, expect, it } from 'vitest';
import { hull } from '../stair/clash-geom.ts';
import { convexHull, ringArea } from './union.ts';

describe('STAV-calouneni 11: konvexní obal', () => {
  it.each([
    ['convexHull', convexHull],
    ['hull', hull],
  ])('STAV-calouneni 11: %s – šum v poloze svislé hrany neubere roh', (_name, fn) => {
    const noisy = [
      { x: 0, y: 0 },
      { x: 600, y: 0 },
      { x: 600, y: 400 },
      { x: 200, y: 400 },
      { x: 58.6, y: 341.4 },
      { x: 2.8e-14, y: 200 },
      { x: -2.8e-14, y: 200.00000000000003 },
    ];
    const ring = fn(noisy);
    expect(ring.some((p) => Math.hypot(p.x, p.y) < 1e-6)).toBe(true);
    expect(ringArea(ring)).toBeCloseTo(240_000 - 11_716, -2);
  });
});
