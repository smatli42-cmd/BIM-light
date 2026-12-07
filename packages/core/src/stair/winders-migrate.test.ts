// Zabíhavá schodiště z dřívějška v obecném výpočtu (etapa K1c): kresba ukázek se nemění – stejné počty
// stupňů, hrany stupňů do pár mm (b se teď měří po tětivě, doplněk E8), nejužší stupeň dál ≥ 130.
// Otisk `__fixtures__/winders-k1b.json` je kostra před K1c (2026-12-07), zaokrouhlená na 0,1 mm.
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample } from '../samples/index.ts';
import BEFORE from './__fixtures__/winders-k1b.json' with { type: 'json' };
import { allStairs, stairGeometry } from './geometry.ts';

interface Flight {
  risers: number;
  going: number;
  narrowest: number | null;
  edges: number[][];
}
const before = BEFORE as Record<string, Flight[]>;
/** Hrana smí odejít nejvýš o tolik (mm): tětiva místo oblouku v lomu U (~6 stupňů v oblouku r = 600). */
const MOVE = 15;

describe('navrh-schodiste-2 / E8, K1c: zabíhavá schodiště z ukázek beze změny kresby', () => {
  it.each(Object.keys(before))('ukázka %s – stejné stupně, hrany do 15 mm, nejužší ≥ 130', (key) => {
    const [scene, idx] = key.split('#') as [string, string];
    const m = buildSample(findSample(scene)!, sequentialIds());
    const s = allStairs(m)[Number(idx)]!;
    const g = stairGeometry(m, s);
    if (typeof g === 'string') throw new Error(g);
    const old = before[key]!;
    expect(g.skeleton.flights.map((f) => f.risers)).toEqual(old.map((f) => f.risers));
    let worst = 0;
    g.skeleton.flights.forEach((f, i) => {
      const o = old[i]!;
      expect(Math.abs(f.going - o.going)).toBeLessThan(1.5);
      if (o.narrowest !== null) expect(f.narrowest!).toBeGreaterThanOrEqual(130);
      f.edges.forEach(([a, b], k) => {
        const [ax, ay, bx, by] = o.edges[k]!;
        worst = Math.max(worst, Math.hypot(a.x - ax!, a.y - ay!), Math.hypot(b.x - bx!, b.y - by!));
      });
    });
    expect(worst).toBeLessThan(MOVE);
  });
});
