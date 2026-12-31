// Hloubka tělesa po ploškách: dotaz projde jen plošky u bodu a dá totéž co nejbližší ze všech plošek zvlášť.
import { describe, expect, it } from 'vitest';
import { workCounts, workSince } from '../memo/work-counts.ts';
import { rng } from '../standards/fuzz.ts';
import { bodyDepth, type DepthPoint } from './body-depth.ts';
import { crossings } from './occlude.ts';

/** Stupně střechy: 40 × 40 šikmých plošek 250 × 250 ve dvou vrstvách za sebou. */
function roof(): DepthPoint[][] {
  const out: DepthPoint[][] = [];
  for (let i = 0; i < 40; i++)
    for (let j = 0; j < 40; j++)
      for (const back of [0, 400]) {
        const at = (x: number, y: number): DepthPoint => ({ x, y, d: 1000 + back + y * 0.7 + (i % 3) * 20 });
        const [x, y] = [i * 250, j * 250];
        out.push([at(x, y), at(x + 250, y), at(x + 250, y + 250), at(x, y + 250)]);
      }
  return out;
}

describe('fronta rychlost: hloubka tělesa v bodě', () => {
  const polys = roof();
  const body = bodyDepth(polys);
  const single = polys.map((p) => bodyDepth([p]));
  const r = rng(5);
  // I body mimo těleso, na hraně plošek a do tolerance vedle obrysu.
  const points = [
    ...Array.from({ length: 60 }, () => ({ x: r() * 11_000 - 500, y: r() * 11_000 - 500 })),
    ...[-0.6, -0.4, 0, 250, 250.3, 10_000, 10_000.4, 10_000.6].map((x) => ({ x, y: 500 })),
  ];

  it('fronta rychlost: je stejná jako nejmenší hloubka ze všech plošek', () => {
    for (const p of points) expect(body.at(p)).toBe(Math.min(...single.map((s) => s.at(p))));
  });

  it('fronta rychlost: zkouší jen plošky kolem bodu, ne všech 3200', () => {
    const before = workCounts();
    for (const p of points) body.at(p);
    expect(workSince(before).depthFace).toBeLessThan(points.length * 40);
  });

  it('fronta rychlost: úsečka protne jen obrysy plošek u ní a průsečíky jsou stejné', () => {
    const [a, b] = [
      { x: 130, y: 900 },
      { x: 2400, y: 1700 },
    ];
    const near = body.ringsNear(a, b);
    expect(near.length).toBeLessThan(150);
    expect(crossings(a, b, near)).toEqual(
      crossings(
        a,
        b,
        body.faces.map((f) => f.ring),
      ),
    );
  });
});
