// Hloubka v bodě se pro týž bod nepočítá znovu a výsledek je stejný jako bez paměti (zakrývání hran v řezu a pohledu).
import { expect, it } from 'vitest';
import type { Vec2 } from '../geometry/index.ts';
import { rng } from '../standards/fuzz.ts';
import { workCounts, workSince } from '../memo/work-counts.ts';
import { bodyDepth } from './body-depth.ts';
import { lastPoint } from './last-point.ts';
import { occluder, visibleParts } from './occlude.ts';

const P = 'STAV-vykon / zakrývání hran';

it(`${P}: střídání dvou bodů počítá každý jednou, jiný bod se stejnými souřadnicemi znovu`, () => {
  const asked: Vec2[] = [];
  const depth = lastPoint((p) => asked.push(p) && p.x + 10 * p.y);
  const [a, b, c] = [
    { x: 1, y: 2 },
    { x: 3, y: 4 },
    { x: 1, y: 2 },
  ];
  expect([a, b, a, b, a].map(depth)).toEqual([21, 43, 21, 43, 21]);
  expect(asked).toEqual([a, b]);
  expect(depth(c)).toBe(21);
  expect(asked).toHaveLength(3);
});

it(`${P}: náhodné pořadí bodů dá totéž co výpočet bez paměti`, () => {
  const plain = (p: Vec2) => Math.sin(p.x) * p.y;
  const kept = lastPoint(plain);
  const r = rng(11);
  const points = Array.from({ length: 6 }, () => ({ x: r() * 100, y: r() * 100 }));
  for (let i = 0; i < 500; i++) {
    const p = points[Math.floor(r() * points.length)] as Vec2;
    expect(kept(p)).toBe(plain(p));
  }
});

it(`${P}: víc ploch u hrany nezvýší počet dotazů na hloubku kreslené střechy`, () => {
  const roof = () =>
    bodyDepth([
      [
        { x: 0, y: 0, d: 1000 },
        { x: 4000, y: 0, d: 1000 },
        { x: 4000, y: 2000, d: 3000 },
        { x: 0, y: 2000, d: 3000 },
      ],
    ]);
  const [a, b] = [
    { x: 100, y: 300 },
    { x: 3900, y: 1700 },
  ];
  const wall = (i: number) =>
    occluder(`w${i}`, 5000, [
      [
        { x: 0, y: 0 },
        { x: 4000, y: 0 },
        { x: 4000, y: 2000 },
        { x: 0, y: 2000 },
      ],
    ]);
  const asked = (walls: number) => {
    const body = roof();
    const before = workCounts();
    const list = Array.from({ length: walls }, (_, i) => wall(i));
    expect(visibleParts(a, b, { elementId: 'r', depth: 1000, body }, list)).toEqual([[a, b]]);
    return workSince(before).depthFace;
  };
  expect(asked(1)).toBeGreaterThan(0);
  expect(asked(30)).toBe(asked(1));
});
