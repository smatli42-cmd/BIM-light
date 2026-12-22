// Hlídač výkonu: stejný výsledek a počet výpočtů (memo/work-counts.ts), ne milisekundy.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { slabWallCuts } from './slab-wall.ts';
import { workCounts, workSince } from '../memo/work-counts.ts';
import { wallGrid } from '../testing/wall-grid.ts';

describe('fronta 12-1: řezy stěna × deska', () => {
  it('fronta 12-1: překryv se počítá jen u stěn, které do obálky desky zasahují', () => {
    const g = wallGrid(5, 4);
    const typeId = Object.keys(g.editor.model.slabTypes)[0];
    const slab = (x: number) =>
      g.run('slab.create', {
        storeyId: g.storeyId,
        typeId,
        rect: { a: vec(x, 500), b: vec(x + 3000, 3500) },
        slabFunction: 'structure',
        topOffset: 1500,
      });
    slab(500);
    slab(90000);
    const before = workCounts();
    slabWallCuts({ ...g.editor.model });
    const { slabWallPair } = workSince(before);
    expect(slabWallPair).toBeLessThan(6);
  });
});
