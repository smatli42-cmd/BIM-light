// Pokyn uživatele 2026-12-15 (standard-rucni-kresleni 2.17): navazující samostatné čáry se kreslí jako jedna
// lomená čára – ostrý roh bez zubu; volné konce ploché, T-spoj a jiné pero se nespojí.
import { describe, expect, it } from 'vitest';
import { joinLinePrimitives } from './join-lines.ts';
import type { Primitive, Stroke } from './primitives.ts';

const S: Stroke = { pen: 3, color: '#000000', lineType: 'solid' };
const line = (pts: [number, number][], stroke = S): Primitive => ({
  kind: 'line',
  points: pts.map(([x, y]) => ({ x, y })),
  closed: false,
  stroke,
  source: { role: 'kresba 2D' },
});
const T = 'pokyn uživatele 2026-12-15 / standard-rucni-kresleni 2.17';

describe(T, () => {
  it(`${T}: dvě čáry do rohu = jedna lomená čára (roh se spojí, ne dva konce)`, () => {
    const out = joinLinePrimitives([
      line([
        [0, 0],
        [100, 0],
      ]),
      line([
        [100, 50],
        [100, 0],
      ]),
    ]);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({
      closed: false,
      points: [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
        { x: 100, y: 50 },
      ],
    });
  });
  it(`${T}: čtyři čáry obdélníku = uzavřený obrys`, () => {
    const out = joinLinePrimitives([
      line([
        [0, 0],
        [100, 0],
      ]),
      line([
        [0, 50],
        [0, 0],
      ]),
      line([
        [100, 0],
        [100, 50],
      ]),
      line([
        [100, 50],
        [0, 50],
      ]),
    ]);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ closed: true });
    expect(out[0]?.kind === 'line' && out[0].points).toHaveLength(4);
  });
  it(`${T}: T-spoj, jiné pero a uzavřené tvary se nespojí`, () => {
    const t = joinLinePrimitives([
      line([
        [0, 0],
        [100, 0],
      ]),
      line([
        [100, 0],
        [200, 0],
      ]),
      line([
        [100, 0],
        [100, 50],
      ]),
    ]);
    expect(t).toHaveLength(3);
    const pen = joinLinePrimitives([
      line([
        [0, 0],
        [100, 0],
      ]),
      line(
        [
          [100, 0],
          [100, 50],
        ],
        { ...S, pen: 5 },
      ),
    ]);
    expect(pen).toHaveLength(2);
    const wall = line([
      [100, 0],
      [100, 50],
    ]);
    const other = joinLinePrimitives([
      line([
        [0, 0],
        [100, 0],
      ]),
      { ...wall, source: { role: 'obrys' } },
    ]);
    expect(other).toHaveLength(2);
  });
});
