import { describe, expect, it } from 'vitest';
import type { GridPanel } from '../panel-grid/types.ts';
import { operationSymbol } from './elevation.ts';

// Světlost křídla 1000 × 1400 (x 0–1000, z 0–1400).
const INNER = [
  { x: 0, y: 0 },
  { x: 1000, y: 0 },
  { x: 1000, y: 1400 },
  { x: 0, y: 1400 },
];

const sym = (op: string, hinge: 'left' | 'right' = 'left') =>
  operationSymbol({ op, hinge } as unknown as GridPanel, INNER).map((l) => l.points.map((p) => [p.x, p.y]));

describe('STAV-okna-dvere 42 (rozhodnutí uživatele 2026-12-11): značka v pohledu – čáry z rohů u pantů, vrchol u kliky', () => {
  it('otvíravé levé: z levých rohů, vrchol uprostřed pravé strany', () => {
    expect(sym('turn', 'left')).toEqual([
      [
        [0, 0],
        [1000, 700],
        [0, 1400],
      ],
    ]);
  });
  it('otvíravé pravé a dveře: z pravých rohů, vrchol uprostřed levé strany', () => {
    expect(sym('turn', 'right')).toEqual([
      [
        [1000, 0],
        [0, 700],
        [1000, 1400],
      ],
    ]);
    expect(sym('door', 'right')).toEqual([
      [
        [1000, 0],
        [0, 700],
        [1000, 1400],
      ],
    ]);
  });
  it('sklopné (panty dole): z dolních rohů, vrchol nahoře uprostřed', () => {
    expect(sym('tilt')).toEqual([
      [
        [0, 0],
        [500, 1400],
        [1000, 0],
      ],
    ]);
  });
  it('vyklápěcí (panty nahoře): z horních rohů, vrchol dole uprostřed', () => {
    expect(sym('top-hung')).toEqual([
      [
        [0, 1400],
        [500, 0],
        [1000, 1400],
      ],
    ]);
  });
  it('otvíravě-sklopné: obě značky podle pantů', () => {
    expect(sym('tilt-turn', 'right')).toEqual([
      [
        [1000, 0],
        [0, 700],
        [1000, 1400],
      ],
      [
        [0, 0],
        [500, 1400],
        [1000, 0],
      ],
    ]);
  });
});
