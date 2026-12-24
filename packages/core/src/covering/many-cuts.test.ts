// Stovky překrytých otvorů odečtených najednou (docs/revize/2026-12-24-data-ai.md RD-116): barva úprav stěny za
// krovem s mnoha kopiemi. Knihovna na nich vyčerpala paměť a program spadl.
import { describe, expect, it } from 'vitest';
import { difference, polygonsArea, rect } from './polygon.ts';

const plate = (w: number) => [{ outer: rect(0, 0, w, 3000), holes: [] }];

describe('revize 2026-12-24 RD-116: odečtení stovek překrytých otvorů', () => {
  it('RD-116: 400 překrytých obdélníků se souběžnými hranami vyjde hned (najednou přes půl minuty)', () => {
    const cuts = Array.from({ length: 400 }, (_, i) => rect(i * 5, 100, i * 5 + 3000, 2900));
    const t0 = Date.now();
    const left = difference(plate(6000), cuts);
    expect(Date.now() - t0).toBeLessThan(8000);
    expect(polygonsArea(left)).toBeCloseTo(6000 * 3000 - 4995 * 2800, 0);
  }, 90_000);

  it('RD-116: po dávkách vyjde stejná plocha a stejné díry jako najednou', () => {
    const cuts = Array.from({ length: 350 }, (_, i) => rect(i * 200 + 50, 100, i * 200 + 140, 2900));
    const left = difference(plate(80_000), cuts);
    expect(left).toHaveLength(1);
    expect(left[0]!.holes).toHaveLength(350);
    expect(polygonsArea(left)).toBeCloseTo(80_000 * 3000 - 350 * 90 * 2800, 0);
  });
});
