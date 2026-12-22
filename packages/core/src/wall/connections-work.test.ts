// Hlídač výkonu: stejný výsledek a počet výpočtů (memo/work-counts.ts), ne milisekundy.
import { describe, expect, it } from 'vitest';
import { wallGrid } from '../testing/wall-grid.ts';
import { allConnections, allWalls, connectionsOf } from './queries.ts';
import { workCounts, workSince } from '../memo/work-counts.ts';

const grid = wallGrid(6, 5);

describe('fronta 10-1: rejstřík napojení stěn', () => {
  it('fronta 10-1: rejstřík napojení dá totéž co průchod vztahů a sestaví se jednou', () => {
    const m = { ...grid.editor.model, relations: { ...grid.editor.model.relations } };
    const before = workCounts();
    for (const w of allWalls(m))
      expect(connectionsOf(m, w.id)).toEqual(
        allConnections(m).filter((c) => c.relating.wallId === w.id || c.related.wallId === w.id),
      );
    expect(workSince(before).connectionIndex).toBe(1);
  });

  it('fronta 10-1: po smazání napojení a po Zpět platí správný seznam', () => {
    const w = allWalls(grid.editor.model).find((x) => connectionsOf(grid.editor.model, x.id).length > 1);
    if (!w) throw new Error('stěna s napojením');
    const was = connectionsOf(grid.editor.model, w.id);
    grid.run('wall.disconnect', { wallId: w.id, end: 'start' });
    expect(connectionsOf(grid.editor.model, w.id).length).toBeLessThan(was.length);
    grid.editor.undo();
    expect(connectionsOf(grid.editor.model, w.id)).toEqual(was);
  });

  it('fronta 10-1: volající smí vrácený seznam měnit, rejstřík to nepokazí', () => {
    const m = grid.editor.model;
    const id = allWalls(m)[0]?.id as string;
    const n = connectionsOf(m, id).length;
    connectionsOf(m, id).length = 0;
    allWalls(m).length = 0;
    expect(connectionsOf(m, id)).toHaveLength(n);
    expect(allWalls(m).length).toBeGreaterThan(0);
  });
});
