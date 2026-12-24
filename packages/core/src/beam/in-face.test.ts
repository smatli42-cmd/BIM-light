// Výměna, jejíž osa leží v líci krokve – oprava, která mění kresbu (docs/revize/2026-12-24-data-ai.md RD-95).
import { describe, expect, it } from 'vitest';
import { boxHit, facePlanes } from './end-cut.ts';

/** Krokev 100 × 160 podél y: x 0–100, z 0–160. */
const rafter = () => {
  const p = (x: number, y: number, z: number) => ({ x, y, z });
  const ring = (y: number) => [p(0, y, 0), p(100, y, 0), p(100, y, 160), p(0, y, 160)];
  const [a, b] = [ring(0), ring(4000)];
  const sides = a.map((q, i) => [q, a[(i + 1) % 4]!, b[(i + 1) % 4]!, b[i]!]);
  return facePlanes([a, b, ...sides]);
};

describe('revize 2026-12-24 RD-95: osa výměny přesně v líci krokve', () => {
  it('RD-95: konec se řeže k témuž líci, ať osa leží o setinu milimetru výš, nebo níž', () => {
    for (const off of [-0.05, -0.01, 0, 0.01, 0.05]) {
      const hit = boxHit({ x: 700, y: 2000, z: 160 + off }, { x: -1, y: 0, z: 0 }, rafter());
      expect([off, hit && Math.round(hit.near.p.x)]).toEqual([off, 100]);
    }
  });

  it('RD-95: osa milimetr nad krokví ji už mine', () => {
    expect(boxHit({ x: 700, y: 2000, z: 161 }, { x: -1, y: 0, z: 0 }, rafter())).toBeNull();
  });
});
