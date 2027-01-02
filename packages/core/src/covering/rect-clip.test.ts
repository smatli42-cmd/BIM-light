// Obdélníky bez knihovny musí vyjít na bit stejně jako z knihovny – jinak by se v kresbě změnilo dělení čar.
import { describe, expect, it } from 'vitest';
import type { Vec2 } from '../geometry/index.ts';
import { difference, planePolygon, rect, type PlanePolygon } from './polygon.ts';
import { intersectPolys } from './polygon.ts';
import { plainRect, rectClip } from './rect-clip.ts';

const P = 'RP3112-1 / průnik obdélníků';

/** Opakovatelná náhodná čísla. */
function random(seed: number) {
  let s = seed;
  return () => (s = (s * 48271) % 2147483647) / 2147483647;
}

/** Totéž počítané knihovnou: obdélník s bodem navíc na hraně zkratka nepozná. */
const withPoint = (r: readonly Vec2[]): Vec2[] => {
  const [a, b] = r as readonly [Vec2, Vec2];
  return [
    a,
    { x: a.x === b.x ? a.x : (a.x + b.x) / 2, y: a.y === b.y ? a.y : (a.y + b.y) / 2 },
    ...r.slice(1),
  ];
};
const byLibrary = (a: readonly Vec2[], b: readonly Vec2[]): PlanePolygon[] =>
  intersectPolys([{ outer: withPoint(a), holes: [] }], [{ outer: b, holes: [] }]);

describe(P, () => {
  it(`${P}: 3000 náhodných dvojic (celá i dělená čísla, společné strany, oba oběhy) vyjde na bit stejně`, () => {
    const next = random(7);
    const grid = [-1200.5, -300, 0, 125.25, 300, 1000 / 3, 2750];
    const value = () =>
      next() < 0.5 ? (grid[Math.floor(next() * grid.length)] as number) : (next() - 0.4) * 9000;
    const some = (): Vec2[] => {
      const r = rect(
        ...(([x0, y0, x1, y1]) =>
          [Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1)] as const)([
          value(),
          value(),
          value(),
          value(),
        ] as [number, number, number, number]),
      );
      const k = Math.floor(next() * 4);
      const turned = [...r.slice(k), ...r.slice(0, k)];
      return next() < 0.5 ? turned : turned.reverse();
    };
    let compared = 0;
    for (let i = 0; i < 3000; i++) {
      const [a, b] = [some(), some()];
      const own = rectClip([{ outer: a, holes: [] }], b);
      if (own) {
        compared++;
        expect(own).toStrictEqual(byLibrary(a, b));
      }
      const plain = plainRect(a);
      if (plain) expect(plain).toStrictEqual(planePolygon(withPoint(a)));
    }
    expect(compared).toBeGreaterThan(1500);
  });

  it(`${P}: skoro společná strana, tenký obdélník, šikmý tvar a díra zůstanou knihovně`, () => {
    const a = rect(0, 0, 1000, 1000);
    const one = (r: readonly Vec2[]) => [{ outer: r, holes: [] }];
    expect(rectClip(one(a), rect(1000.0000001, 0, 2000, 1000))).toBeNull();
    expect(rectClip(one(a), rect(0, 0, 0.0001, 1000))).toBeNull();
    expect(
      rectClip(
        one([
          { x: 0, y: 0 },
          { x: 10, y: 1 },
          { x: 10, y: 9 },
          { x: 0, y: 9 },
        ]),
        a,
      ),
    ).toBeNull();
    expect(rectClip(difference(one(a), [rect(100, 100, 200, 200)]), a)).toBeNull();
    expect(plainRect(rect(0, 0, 1, 1))).toBeNull();
  });
});
