// Pomůcky editoru značky typu (STAV-predmety P2 4, Rozhodl Code 9).
import { describe, expect, it } from 'vitest';
import { arcThrough, finishDraft, pickSymbolShape, snapSymbolPoint } from './symbol-edit.ts';
import type { SymbolShape } from './types.ts';

const N = 'STAV-predmety P2 4';
const SQ: SymbolShape = {
  kind: 'line',
  points: [
    { x: 0, y: 0 },
    { x: 400, y: 0 },
    { x: 400, y: 400 },
    { x: 0, y: 400 },
  ],
  closed: true,
  role: 'outline',
};

describe(N, () => {
  it(`${N}: přichycení na bod značky v toleranci, jinak na mřížku 10 mm (Rozhodl Code 9)`, () => {
    expect(snapSymbolPoint({ x: 396, y: 7 }, [SQ], 10)).toEqual({ x: 400, y: 0 });
    expect(snapSymbolPoint({ x: 123, y: 247 }, [SQ], 10)).toEqual({ x: 120, y: 250 });
  });

  it(`${N}: oblouk třemi body – střed, poloměr a směr přes prostřední bod`, () => {
    const a = arcThrough({ x: 100, y: 0 }, { x: 0, y: 100 }, { x: -100, y: 0 }, 'inner');
    expect(a).toMatchObject({ kind: 'arc', r: 100, from: 0, to: 180 });
    const b = arcThrough({ x: 100, y: 0 }, { x: 0, y: -100 }, { x: -100, y: 0 }, 'inner');
    expect(b).toMatchObject({ from: 0, to: -180 });
    expect(arcThrough({ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 2 }, 'inner')).toBeNull();
  });

  it(`${N}: dokončení – obdélník 2 body, lomená čára uzavřená klikem do prvního bodu, výplň ≥ 3 body`, () => {
    expect(
      finishDraft(
        'rect',
        [
          { x: 0, y: 0 },
          { x: 100, y: 50 },
        ],
        'inner',
      ),
    ).toMatchObject({ closed: true });
    const closed = finishDraft(
      'line',
      [SQ.points[0]!, SQ.points[1]!, SQ.points[2]!, SQ.points[0]!],
      'hidden',
    );
    expect(closed).toMatchObject({ closed: true, role: 'hidden' });
    expect(closed?.kind !== 'arc' && closed?.points).toHaveLength(3);
    expect(finishDraft('fill', [SQ.points[0]!, SQ.points[1]!], 'inner')).toBeNull();
    // Kontrola rozdílu: dvojklik přidá poslední bod dvakrát – uloží se bez nulové úsečky.
    const twice = finishDraft('line', [SQ.points[0]!, SQ.points[1]!, SQ.points[1]!], 'inner');
    expect(twice?.kind !== 'arc' && twice?.points).toHaveLength(2);
  });

  it(`${N}: výběr klikem – čára v toleranci, výplň uvnitř, nic mimo`, () => {
    const fill: SymbolShape = {
      kind: 'fill',
      points: [
        { x: 500, y: 0 },
        { x: 600, y: 0 },
        { x: 550, y: 100 },
      ],
    };
    expect(pickSymbolShape([SQ, fill], { x: 200, y: 4 }, 10)).toBe(0);
    expect(pickSymbolShape([SQ, fill], { x: 550, y: 30 }, 10)).toBe(1);
    expect(pickSymbolShape([SQ, fill], { x: 200, y: 200 }, 10)).toBe(-1);
  });
});

describe('STAV-predmety P3 1: podklad editoru značky', () => {
  const ring = [
    { x: 0, y: 0 },
    { x: 100, y: 0 },
    { x: 100, y: 50 },
    { x: 0, y: 50 },
  ];

  it('STAV-predmety P3 1: přichytí se na roh podkladu, pak na jeho hranu, jinak mřížka', () => {
    expect(snapSymbolPoint({ x: 97, y: 48 }, [], 5, [ring])).toEqual({ x: 100, y: 50 });
    expect(snapSymbolPoint({ x: 43, y: 52 }, [], 5, [ring])).toEqual({ x: 43, y: 50 });
    expect(snapSymbolPoint({ x: 43, y: 72 }, [], 5, [ring])).toEqual({ x: 40, y: 70 });
  });
});
