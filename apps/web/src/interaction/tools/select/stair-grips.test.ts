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
      stairs: { s: { ...model.stairs['s'], footprintFrom: 'zones' } },
    } as unknown as Model;
    expect(stairGripPoints(zones, 's')).toEqual([{ x: 3000, y: -500 }]);
    expect(stairGripCommand(zones, 's', 0, { x: 1, y: 2 })[0]).toBe('stair.updateSupport');
    expect(stairGripPoints(model, 's')).toHaveLength(4);
  });
});
