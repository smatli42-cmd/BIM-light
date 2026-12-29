// Revize neměnnosti 2026-12-29: sjednocení obrysů nesmí záviset na natočení stavby.
import { describe, expect, it } from 'vitest';
import type { Vec2 } from '../geometry/index.ts';
import { polygonsArea, unionNear } from './polygon.ts';
import { stitched } from './stitch.ts';

const rect = (x: number, y: number, w: number, h: number): Vec2[] => [
  { x, y },
  { x: x + w, y },
  { x: x + w, y: y + h },
  { x, y: y + h },
];
const turned = (r: readonly Vec2[], deg: number): Vec2[] => {
  const [c, s] = [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];
  return r.map((p) => ({ x: 1000 + c * p.x - s * p.y, y: 2000 + s * p.x + c * p.y }));
};
/** Podesta a tři stupně, které se jí dotýkají jen částí hrany. */
const STAIR = [
  rect(0, 0, 2200, 1000),
  rect(0, 1000, 1000, 270),
  rect(1200, 1000, 1000, 270),
  rect(0, 1270, 1000, 270),
];

describe('revize neměnnosti 2026-12-29: sjednocení obrysů', () => {
  it.each([0, 23.7, 41, 90, 133.3])(
    'základ 4: schodiště natočené o %s° má jeden obrys se stejnou plochou',
    (deg) => {
      const out = unionNear(STAIR.map((r) => turned(r, deg)));
      expect(out).toHaveLength(1);
      expect(polygonsArea(out)).toBeCloseTo(2200 * 1000 + 3 * 270_000, 0);
    },
  );

  it('základ 4: obrysy v osách zůstanou beze změny a skutečná mezera (1 mm) se nezacelí', () => {
    expect(stitched(STAIR)).toEqual(STAIR);
    expect(unionNear([rect(0, 0, 100, 100), rect(101, 0, 100, 100)])).toHaveLength(2);
  });
});
