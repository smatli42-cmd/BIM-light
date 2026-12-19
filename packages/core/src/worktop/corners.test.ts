import { describe, expect, it } from 'vitest';
import { cornersFromContour, roundRing } from './corners.ts';

const area = (r: readonly { x: number; y: number }[]) =>
  Math.abs(
    r.reduce((s, p, i) => {
      const q = r[(i + 1) % r.length] as { x: number; y: number };
      return s + p.x * q.y - q.x * p.y;
    }, 0),
  ) / 2;

const RECT = [
  { x: 0, y: 0 },
  { x: 2000, y: 0 },
  { x: 2000, y: 700 },
  { x: 0, y: 700 },
];

describe('pracovní deska – zaoblené rohy (PM5-10)', () => {
  it('fronta-nalezu-2 PM5-10: roh R 200 ubere (1 − π/4)·r² a obálka zůstane', () => {
    const out = roundRing(RECT, [{ at: { x: 2000, y: 0 }, radius: 200 }]);
    expect(out.length).toBeGreaterThan(8);
    expect(area(out)).toBeCloseTo(2000 * 700 - (1 - Math.PI / 4) * 200 * 200, -3);
    expect(Math.max(...out.map((p) => p.x))).toBeCloseTo(2000, 6);
    expect(Math.min(...out.map((p) => p.y))).toBeCloseTo(0, 6);
  });

  it('fronta-nalezu-2 PM5-10: poloměr větší než půl hrany se zmenší, roh mimo vrchol se přeskočí', () => {
    const out = roundRing(RECT, [
      { at: { x: 0, y: 700 }, radius: 1000 },
      { at: { x: 500, y: 500 }, radius: 50 },
    ]);
    const xs = out.filter((p) => Math.abs(p.y - 700) < 1e-6).map((p) => p.x);
    expect(Math.min(...xs)).toBeCloseTo(350, 3);
    expect(out).toContainEqual({ x: 2000, y: 0 });
  });

  it('fronta-nalezu-2 PM5-10: z obrysu s obloukem ($sheet) vyjde roh a poloměr', () => {
    const k = Math.tan(Math.PI / 8);
    const contour = {
      points: [
        { x: 0, y: 0 },
        { x: 1700, y: 0 },
        { x: 2000, y: 300 },
        { x: 2000, y: 700 },
        { x: 0, y: 700 },
      ],
      bulges: [0, k, 0, 0, 0],
    };
    const cs = cornersFromContour(contour);
    expect(cs).toHaveLength(1);
    expect(cs[0]?.radius).toBeCloseTo(300, 6);
    expect(cs[0]?.at.x).toBeCloseTo(2000, 6);
    expect(cs[0]?.at.y).toBeCloseTo(0, 6);
  });
});
