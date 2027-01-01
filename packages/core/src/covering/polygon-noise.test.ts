// Průnik ploch nesmí záviset na šumu výpočtu (docs/revize/2026-12-29-zastarale-vysledky.md).
import type { MultiPolygon, Pair } from 'polygon-clipping';
import { describe, expect, it } from 'vitest';
import type { Vec2 } from '../geometry/index.ts';
import { signedArea } from '../slab/geometry.ts';
import { rng } from '../standards/fuzz.ts';
import { clipRect, difference, differenceNear, planePolygon, polygonsArea } from './polygon.ts';
import { polygonClip } from './robust-clip.ts';

const N = 'základ 4: průnik ploch';

/** Valbová střecha 10 × 7 m rozdělená na čtyři plochy (nároží pod 45°). */
const HIP: Vec2[][] = [
  [
    [-500, -500],
    [9500, -500],
    [6000, 3000],
    [3000, 3000],
  ],
  [
    [9500, -500],
    [9500, 6500],
    [6000, 3000],
  ],
  [
    [9500, 6500],
    [-500, 6500],
    [3000, 3000],
    [6000, 3000],
  ],
  [
    [-500, 6500],
    [-500, -500],
    [3000, 3000],
  ],
].map((r) => r.map(([x, y]) => ({ x: x as number, y: y as number })));

describe(N, () => {
  it(`${N}: bok skříně přes nároží neztratí část za nárožím, i když je hrana o 1e-14 šikmá`, () => {
    const board = [
      { x: 8218, y: 84.07149395067245 },
      { x: 8218, y: 66.07149395067245 },
      { x: 9000, y: 66.07149395067249 },
      { x: 9000, y: 84.07149395067249 },
    ];
    // Plocha střechy, jak ji spočítá sklon a okap: rohy s vlastním šumem.
    const face = [
      { x: -499.9999999999999, y: -499.9999999999999 },
      { x: 9500, y: -499.99999999999966 },
      { x: 6000.000000000001, y: 3000.0000000000005 },
      { x: 3000.0000000000005, y: 3000.0000000000005 },
    ];
    const side = [
      { x: 9500, y: -499.99999999999886 },
      { x: 9500, y: 6499.999999999999 },
      { x: 6000.000000000001, y: 3000.0000000000005 },
    ];
    const parts = [face, side].flatMap((f) => clipRect(planePolygon(board), f));
    expect(polygonsArea(parts)).toBeCloseTo(782 * 18, 1);
  });

  it(`${N}: obdélník s náhodným šumem se plochami střechy rozdělí beze zbytku`, () => {
    const r = rng(1);
    for (let n = 0; n < 400; n++) {
      const [x, y] = [Math.round(r() * 8000), r() * 6000];
      const [w, h] = [300 + Math.round(r() * 700), 18];
      const e = () => (r() - 0.5) * 2e-13;
      const box = [
        { x: x + e(), y: y + e() },
        { x: x + w + e(), y: y + e() },
        { x: x + w + e(), y: y + h + e() },
        { x: x + e(), y: y + h + e() },
      ];
      const area = polygonsArea(HIP.flatMap((f) => clipRect(planePolygon(box), f)));
      const rest = polygonsArea(difference(planePolygon(box), HIP));
      expect(area + rest, `pokus ${n}: ${JSON.stringify(box)}`).toBeGreaterThan(w * h - 4);
    }
  });

  it(`${N}: šikmý řez obdélníkem se šumem dá dohromady celý obdélník (stejně řeže i 3D)`, () => {
    const r = rng(5);
    const area = (m: MultiPolygon) => m.reduce((s, p) => s + Math.abs(signedArea((p[0] ?? []).map(([x, y]) => ({ x, y })))), 0); // prettier-ignore
    for (let n = 0; n < 1500; n++) {
      const e = () => (r() - 0.5) * 2e-12;
      const [x, y, w, h] = [r() * 5000, r() * 5000, 100 + r() * 900, 10 + r() * 400];
      const at = (px: number, py: number): Pair => [px + e(), py + e()];
      const box = [[[at(x, y), at(x + w, y), at(x + w, y + h), at(x, y + h)]]];
      const c = x + y + (w + h) * r();
      const [a, b]: [Pair, Pair] = [[c + 9000, -9000], [c - 9000, 9000]]; // prettier-ignore
      const below: MultiPolygon = [[[a, b, [-20000, 9000], [-20000, -9000]]]];
      const above: MultiPolygon = [[[a, [30000, -9000], [30000, 9000], b]]];
      const parts = [below, above].map((half) => area(polygonClip.intersection(box, half)));
      // Kde knihovna spadne, řeže se zaokrouhleně na 0,01 mm (robust): do 10 mm² nejde o ztracený kus.
      expect(Math.abs((parts[0] ?? 0) + (parts[1] ?? 0) - w * h), `pokus ${n}`).toBeLessThan(10);
    }
  });
});

describe('základ 4: rozdíl ploch', () => {
  it('odečtený kus, který se dotýká díry hranou s bodem jen téměř v přímce, se nepřidá zpátky', () => {
    const ring = (...r: [number, number][]) => r.map(([x, y]) => ({ x, y }));
    // Souřadnice i se šumem, jak je spočte střecha se stropem.
    const field = ring(
      [-500.0000000000001, -500.0000000000001],
      [5000.000000000004, 5000],
      [1500.148870644787, 8499.851129355215],
      [1500.148870644787, 1500.1488706447863],
    );
    const hole = ring(
      [1704.9999999999993, 1772],
      [1967, 2039.4770670826838],
      [4467, 4591.739157566304],
      [4467, 4466.999999999999],
      [1967, 1966.9999999999993],
      [1772.0000000000007, 1772],
    );
    const cut = ring([1705, 4696], [1705, 1772.0000000000007], [4467, 4591.739157566304], [4467, 4696]);
    const left = [{ outer: field, holes: [hole] }];
    const want = polygonsArea(left) - polygonsArea(planePolygon(cut));
    expect(Math.abs(polygonsArea(differenceNear(left, [cut])) - want)).toBeLessThan(200);
  });
});
