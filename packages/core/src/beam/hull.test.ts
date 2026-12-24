// Obrys trámu v půdorysu (docs/revize/2026-12-24-data-ai.md RD-113): konvexní obal nesmí ztratit roh.
import { describe, expect, it } from 'vitest';
import { hull2 } from './geometry.ts';

describe('revize 2026-12-24 RD-113: konvexní obal bodů s šumem', () => {
  it('RD-113: tři body na téže svislici se šumem 1e-12 – obdélník má dál čtyři rohy', () => {
    const e = 2e-12;
    const pts = [
      { x: 0, y: 0 },
      { x: 0, y: 100 },
      { x: 300, y: 0 },
      { x: 300 + 1e-13 * 4, y: 100 },
      { x: 300 + e, y: 0 },
    ];
    expect(hull2(pts)).toHaveLength(4);
  });

  it('RD-113: šum na kterékoli straně a v kterémkoli pořadí roh neodebere', () => {
    for (let n = 0; n < 500; n++) {
      const noise = (k: number) => (((n * 7919 + k * 104729) % 13) - 6) * 2e-13;
      const pts = [0, 1, 2].flatMap((r) =>
        [
          [0, 0],
          [300, 0],
          [300, 100],
          [0, 100],
        ].map(([x, y], i) => ({ x: x! + noise(r * 8 + i), y: y! + noise(r * 8 + i + 4) })),
      );
      expect(
        hull2(pts).filter((p) => Math.round(p.x) === 300 && Math.round(p.y) === 100).length,
      ).toBeGreaterThan(0);
      expect(
        hull2(pts).filter((p) => Math.round(p.x) === 0 && Math.round(p.y) === 100).length,
      ).toBeGreaterThan(0);
    }
  });
});
