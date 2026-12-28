// Hlídač výkonu: stejný výsledek a počet výpočtů (memo/work-counts.ts), ne milisekundy.
import { describe, expect, it } from 'vitest';
import { nearestOnPath, vec } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { wallGrid } from '../testing/wall-grid.ts';
import { connectionAt, CONNECT_TOL } from './auto-connect.ts';
import { allWallGeometry } from './geometry.ts';
import { allWalls } from './queries.ts';
import { workCounts, workSince } from '../memo/work-counts.ts';

const grid = wallGrid(6, 5);
/** Čerstvý model: vlastní tabulka prvků, takže ho nezná žádná mezipaměť (ani podle částí stavby, 11-2). */
const copy = (m: Model): Model => ({ ...m, elements: { ...m.elements } });

describe('fronta 10-2: samočinné napojení', () => {
  it('fronta 10-2: hledání napojení počítá jen stěny u bodu a najde totéž co úplný průchod', () => {
    const base = grid.editor.model;
    for (const p of [vec(6000, 4000), vec(6000, 4062), vec(1000, 2000), vec(24000, 9000), vec(4125, 6000)]) {
      const m = copy(base);
      const before = workCounts();
      const link = connectionAt(m, grid.storeyId, p);
      expect(workSince(before).wallBuild).toBeLessThan(allWalls(m).length / 2);
      const onFace = allWalls(m).find((w) => {
        const g = allWallGeometry(m, grid.storeyId).get(w.id);
        return (['ref', 'opp', 'axis'] as const).some(
          (f) => !!g && nearestOnPath(g.faces[f], p).distance <= CONNECT_TOL,
        );
      });
      expect(link?.wallId).toBe(onFace?.id);
    }
  });
});
