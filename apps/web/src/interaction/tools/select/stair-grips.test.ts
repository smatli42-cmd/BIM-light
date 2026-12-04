// Úchopy schodiště (fronta R1204-9, kontrola S5a): pomocná čára při tažení vede od souvisejícího bodu –
// u bodu čáry od předchozího bodu (první bod žádnou), u sloupku od jeho původní polohy, ne z konce čáry.
import { describe, expect, it } from 'vitest';
import type { Model } from '@bim-light/core';
import { stairGripFrom } from './stair-grips.ts';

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
