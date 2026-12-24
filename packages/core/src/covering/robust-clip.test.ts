// Revize 2026-12-24 (RD-56): knihovna průniků se na rozích lišících se o miliardtiny mm zacyklí navždy.
// Tvary jsou vrstvy valbové střechy, na kterých to našla zátěžová zkouška (roof.setEdge, zamrzl celý program).
// Bez opravy test nikdy neskončí (ne jen neprojde).
import { describe, expect, it } from 'vitest';
import type { MultiPolygon } from 'polygon-clipping';
import { pointInPolygon } from '../selection/pick.ts';
import { differenceNear, polygonsArea, union } from './polygon.ts';
import { welded } from './robust-clip.ts';

const P = 10096.603918765679;
const Q = 10096.603918765677;
const X = 13096.603918765679;
// prettier-ignore
const LAYERS: MultiPolygon[] = [
  [[[[-993.2501144410637, 10060.918152792568], [3891.0420322719006, 3891.0420322719006], [6891.042032271899, 3891.0420322718996], [X, P]]]],
  [[[[X, P], [-965.0000000000009, 10096.603918765675], [1105.9628074163247, 7480.547469201434], [10480.547469201434, 7480.547469201434]]]],
  [[[[X, Q], [-978.3234394917736, 10079.773645576795], [3907.704658188566, 3907.704658188566], [6907.704658188567, 3907.704658188566]]]],
  [[[[X, Q], [-982.1933181823315, 10074.885184484587], [3903.3847181360975, 3903.3847181360975], [6903.3847181361, 3903.384718136097]]]],
];

const points = (m: MultiPolygon) => (m[0]?.[0] ?? []).map(([x, y]) => ({ x, y }));

describe('revize 2026-12-24 RD-56: průnik vrstev střechy se nezacyklí', () => {
  it('RD-56: rozdíl vrstev střechy doběhne a zbyde jen úzký pruh při okraji', () => {
    const [a = [], ...b] = LAYERS.map(points);
    const whole = [{ outer: a, holes: [] }];
    const rest = polygonsArea(differenceNear(whole, b));
    expect(rest).toBeGreaterThan(0);
    expect(rest).toBeLessThan(polygonsArea(whole) / 100);
  });

  it('RD-56: vstup bez skoro stejných souřadnic se nemění', () => {
    const a: MultiPolygon = [
      [
        [
          [0.1, 0.2],
          [1000.3, 0.2],
          [1000.3, 500.7],
          [0.1, 500.7],
        ],
      ],
    ];
    const input = [a, a];
    expect(welded(input)).toBe(input);
  });
});

describe('revize 2026-12-24 RD-62: překryté stěny dvou domů se společným rohem', () => {
  // prettier-ignore
  const WALLS = [
    [[0, 0], [0, 0], [10000, 0], [10000, 0], [9700, 300], [300, 300]],
    [[10000, 8000], [10000, 8000], [0, 8000], [0, 8000], [300, 7700], [9700, 7700]],
    [[0, 8000], [0, 8000], [0, 0], [0, 0], [300, 300], [300, 7699.999999999999]],
    [[0, 0], [28000, 0], [27535, 465], [465, 465]],
    [[28000, 9001], [0, 9000], [465.0000000000002, 8535.0166068463], [27535, 8535.983392560585]],
    [[0, 9000], [0, 125], [465, 125], [465, 8535.0166068463]],
    [[0, 125], [0, 0], [125, 125]],
    [[300, 6000], [4000, 6000], [4000, 6300], [300, 6300]],
  ].map((r) => r.map(([x = 0, y = 0]) => ({ x, y })));

  it('RD-62: sjednocení nespadne a pokryje každou stěnu', () => {
    const all = union([], WALLS);
    for (const wall of WALLS) {
      const c = { x: 0, y: 0 };
      for (const p of wall) [c.x, c.y] = [c.x + p.x / wall.length, c.y + p.y / wall.length];
      expect(
        all.some((a) => pointInPolygon(c, a.outer)),
        JSON.stringify(c),
      ).toBe(true);
    }
  });
});
