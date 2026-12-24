// Revize 2026-12-24 (RD-56): knihovna průniků se na rozích lišících se o miliardtiny mm zacyklí navždy.
// Tvary jsou vrstvy valbové střechy, na kterých to našla zátěžová zkouška (roof.setEdge, zamrzl celý program).
// Bez opravy test nikdy neskončí (ne jen neprojde).
import { describe, expect, it } from 'vitest';
import type { MultiPolygon } from 'polygon-clipping';
import { differenceNear, polygonsArea } from './polygon.ts';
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
