import { describe, expect, it } from 'vitest';
import { NO_ZOOM, zoomAt, zoomed } from './stage-zoom.ts';

const N = 'připomínka A5d (zoom v editoru sestavy)';

describe(`${N}: kolečko přibližuje k místu kurzoru`, () => {
  it(`${N}: bod pod kurzorem zůstane na místě, krok 1,15, meze přiblížení`, () => {
    const at = { k: 0.1, x: 50, y: 300 };
    const c = { x: 200, y: 150 };
    const v = zoomAt(NO_ZOOM, c, true);
    expect(v.z).toBeCloseTo(1.15);
    // Bod modelu pod kurzorem: (200 − 50) / 0,1 = 1500 mm → po přiblížení zase v x = 200.
    const z = zoomed(at, v);
    expect(z.x + 1500 * z.k).toBeCloseTo(200);
    expect(z.y - 1500 * z.k).toBeCloseTo(150); // výška (300 − 150) / 0,1 = 1500 mm zůstane pod kurzorem
    let far = NO_ZOOM;
    for (let i = 0; i < 100; i++) far = zoomAt(far, c, true);
    expect(far.z).toBe(40);
  });
});
