// Revize 2026-12-24 (RD-56): knihovna průniků se na rozích lišících se o miliardtiny mm zacyklí navždy.
// Tvary jsou vrstvy valbové střechy, na kterých to našla zátěžová zkouška (roof.setEdge, zamrzl celý program).
// Bez opravy test nikdy neskončí (ne jen neprojde).
import { describe, expect, it } from 'vitest';
import type { MultiPolygon } from 'polygon-clipping';
import { polygonClip } from './robust-clip.ts';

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

const area = (m: MultiPolygon) =>
  m
    .flat()
    .reduce(
      (s, r) =>
        s + r.reduce((t, [x, y], i) => t + (x * (r[i + 1]?.[1] ?? y) - (r[i + 1]?.[0] ?? x) * y) / 2, 0),
      0,
    );

describe('revize 2026-12-24 RD-56: průnik tvarů se nikdy nezacyklí', () => {
  it('RD-56: rozdíl vrstev střechy doběhne a zbyde jen úzký pruh při okraji', () => {
    const [a, ...b] = LAYERS as [MultiPolygon, ...MultiPolygon[]];
    const rest = polygonClip.difference(a, ...b);
    expect(area(rest)).toBeGreaterThan(0);
    expect(area(rest)).toBeLessThan(Math.abs(area(a)) / 100);
  });

  it('RD-56: vstup bez skoro stejných souřadnic se nemění ani o zlomek', () => {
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
    expect(area(polygonClip.union(a))).toBe(area(polygonClip.union(a, a)));
    expect(polygonClip.union(a)[0]?.[0]).toEqual(expect.arrayContaining(a[0]?.[0] ?? []));
  });
});
