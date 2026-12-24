// Hrany zábradlí z tisíců dílků (docs/revize/2026-12-24-data-ai.md RD-102): každá hrana se porovnávala s každým
// dílkem a program na minuty zamrzl.
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../covering/frame.ts';
import { boxIndex, pointIndex } from './box-index.ts';
import { solidEdges, type EdgeSolid } from './solid-edges.ts';

const p = (x: number, y: number, z: number): Vec3 => ({ x, y, z });

/** Svislý sloupek 20 × 20 × 900 v bodě y. */
function baluster(y: number): EdgeSolid {
  const at = (z: number) => [p(0, y, z), p(20, y, z), p(20, y + 20, z), p(0, y + 20, z)];
  const [low, top] = [at(0), at(900)];
  const sides = low.map((a, i) => {
    const j = (i + 1) % 4;
    return [a, low[j]!, top[j]!, top[i]!];
  });
  return { faces: [[...low].reverse(), top, ...sides] };
}

describe('revize 2026-12-24 RD-102: zábradlí z tisíců dílků', () => {
  it('RD-102: hrany 8000 sloupků v řadě se spočítají za pár vteřin', () => {
    const edges = solidEdges(Array.from({ length: 8000 }, (_, i) => baluster(i * 50)));
    expect(edges).toHaveLength(8000 * 12 * 6);
  }, 15_000);

  it('RD-102: u bodu se najde každé těleso, které ho obaluje, i dlouhé madlo', () => {
    const post = { lo: p(-510, -260, 0), hi: p(-490, -240, 900) };
    const rail = { lo: p(-9000, -300, 900), hi: p(9000, 9000, 950) };
    const at = boxIndex([post, rail], 1);
    expect(at(p(-489.5, -250, 0))).toEqual(expect.arrayContaining([post, rail]));
    expect(at(p(5000, 5000, 0))).toEqual([rail]);
  });

  it('RD-102: body v kvádru se najdou na hranici čtverce i u dlouhé hrany, stejné jen jednou', () => {
    const points = [p(0, 0, 0), p(250, 0, 0), p(250, 0, 0), p(-0.005, 0, 0), p(90_000, 0, 5)];
    const near = pointIndex(points, 0.01);
    expect(near(p(0, 0, 0), p(250, 0, 0))).toHaveLength(3);
    expect(near(p(0, 0, 0), p(90_000, 0, 5))).toHaveLength(4);
    expect(near(p(0, 0, 1), p(90_000, 0, 4))).toHaveLength(0);
  });
});
