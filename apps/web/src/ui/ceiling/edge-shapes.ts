// Tvary hran mezi výškami pro obrázky panelu (docs/navrh-podhledy/rezy.js, obrRez), výchozí míry v mm.
import type { CeilingEdgeKind } from '@bim-light/core';

export type P = readonly [number, number];

export const arc = (cx: number, cy: number, r: number, a0: number, a1: number, n = 10): P[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  });

/** Rozdíl výšek v obrázku (mm) a tloušťka čáry desky. */
export const DZ = 190;
export const DROP = 210;
export const T = 3.4;

/** Vyšší deska začíná v `hi`, `parts` = další desky, `led` = pásek, `lit` = okraj lemu, přes který svítí. */
export interface Shape {
  readonly hi: number;
  readonly parts: readonly (readonly P[])[];
  readonly led?: P;
}

export const SHAPES: Readonly<Record<CeilingEdgeKind, Shape>> = {
  straight: {
    hi: 0,
    parts: [
      [
        [0, 0],
        [0, DZ],
      ],
    ],
  },
  led: {
    hi: -100,
    parts: [
      [
        [0, 0],
        [0, 30],
      ],
      [
        [-100, 0],
        [-100, DZ],
      ],
    ],
    led: [-13, 30],
  },
  floating: {
    hi: -80,
    parts: [
      [
        [-80, 0],
        [-80, DZ],
      ],
    ],
  },
  ledCorner: {
    hi: 0,
    parts: [
      [
        [0, 30],
        [0, DZ],
      ],
    ],
    led: [2, 15],
  },
  sloped: {
    hi: DZ,
    parts: [
      [
        [0, 0],
        [DZ, DZ],
      ],
    ],
  },
  round: { hi: 120, parts: [[[0, 0], [0, DZ - 120], ...arc(120, DZ - 120, 120, 180, 90)]] },
  step: {
    hi: 60,
    parts: [
      [
        [0, 0],
        [0, DZ / 2],
        [60, DZ / 2],
        [60, DZ],
      ],
    ],
  },
  custom: {
    hi: 90,
    parts: [
      [
        [0, 0],
        [0, 25],
        ...arc(45, 25, 45, 180, 90, 6),
        ...arc(45, DZ - 12, 45, 270, 360, 6).map(([x, y]): P => [x, Math.max(y, 70)]),
        [90, DZ],
      ],
    ],
  },
};
