// Úchopy schodiště (fronta R1204-9, kontrola S5a): pomocná čára při tažení vede od souvisejícího bodu –
// u bodu čáry od předchozího bodu (první bod žádnou), u sloupku od jeho původní polohy, ne z konce čáry.
import { describe, expect, it } from 'vitest';
import type { Model } from '@bim-light/core';
import { stairGripCommand, stairGripFrom, stairGripPoints } from './stair-grips.ts';

const model = {
  stairs: {
    s: {
      points: [
        { x: 0, y: 0 },
        { x: 3000, y: 0 },
        { x: 3000, y: 2000 },
      ],
      supports: [{ point: { x: 3000, y: -500 } }],
    },
  },
} as unknown as Model;

describe('fronta R1204-9: úchopy schodiště – odkud vede pomocná čára', () => {
  it('fronta R1204-9: sloupek od své polohy, bod čáry od předchozího, první bod bez pomocné čáry', () => {
    expect(stairGripFrom(model, 's', 3)).toEqual({ x: 3000, y: -500 });
    expect(stairGripFrom(model, 's', 2)).toEqual({ x: 3000, y: 0 });
    expect(stairGripFrom(model, 's', 0)).toBeNull();
  });
});

describe('navrh-schodiste-2 / 2.3: úchopy schodiště se stopou po zónách', () => {
  it('navrh-schodiste-2 / 2.3: body čáry se nenabízejí (stopa je pevná), sloupky ano', () => {
    const zones = {
      stairs: { s: { ...model.stairs['s'], footprintFrom: 'zones', footprint: [] } },
    } as unknown as Model;
    expect(stairGripPoints(zones, 's')).toEqual([{ x: 3000, y: -500 }]);
    expect(stairGripCommand(zones, 's', 0, { x: 1, y: 2 })?.[0]).toBe('stair.updateSupport');
    expect(stairGripPoints(model, 's')).toHaveLength(4);
  });
});

describe('navrh-schodiste-2 / 2.3: úchopy hranic zón (K1b, U6 bod 4)', () => {
  const flight = {
    kind: 'flight',
    left: [
      { x: 0, y: 1000 },
      { x: 2000, y: 1000 },
    ],
    right: [
      { x: 0, y: 0 },
      { x: 2000, y: 0 },
    ],
    risers: null,
  };
  const m = {
    stairs: {
      s: { points: [], supports: [{ point: { x: 9, y: 9 } }], footprintFrom: 'zones', footprint: [flight] },
    },
  } as unknown as Model;

  it('navrh-schodiste-2 / 2.3: konec, začátek, levý a pravý okraj ramene, pak sloupek', () => {
    expect(stairGripPoints(m, 's')).toEqual([
      { x: 0, y: 500 },
      { x: 2000, y: 500 },
      { x: 1000, y: 1000 },
      { x: 1000, y: 0 },
      { x: 9, y: 9 },
    ]);
    expect(stairGripCommand(m, 's', 4, { x: 1, y: 1 })).toEqual([
      'stair.updateSupport',
      { stairId: 's', index: 0, point: { x: 1, y: 1 } },
    ]);
  });

  it('navrh-schodiste-2 / E3: tažení konce ramene = stair.setFootprint s celou stopou, začátek stojí', () => {
    const [name, p] = stairGripCommand(m, 's', 1, { x: 2400, y: 700 }) ?? ['', {}];
    expect(name).toBe('stair.setFootprint');
    const z = (p['zones'] as { left: { x: number }[] }[])[0];
    expect(z?.left.map((q) => q.x)).toEqual([0, 2400]);
    expect(stairGripFrom(m, 's', 1)).toEqual({ x: 2000, y: 500 });
  });

  it('fronta R1207-2: tažení, které nejde provést, nic nepošle (žádný prázdný krok Zpět)', () => {
    expect(stairGripCommand(m, 'neni', 1, { x: 2400, y: 700 })).toBeNull();
  });
});
