// Hlídač výkonu: stejný výsledek a počet výpočtů (memo/work-counts.ts), ne milisekundy.
import { describe, expect, it } from 'vitest';
import { workCounts, workSince } from '../memo/work-counts.ts';
import { FIELD, wallGrid } from '../testing/wall-grid.ts';
import { allRoomGeometry, allRooms, roomInfo } from './queries.ts';

describe('fronta 26-2: roomInfo v cyklu', () => {
  it('fronta 26-2: všechny místnosti podlaží se spočítají jednou; po změně a po Zpět sedí', () => {
    const g = wallGrid(3, 2);
    const m = { ...g.editor.model };
    const before = workCounts();
    const areas = allRooms(m).map((r) => roomInfo(m, r).area);
    expect(workSince(before).roomSet).toBe(1);
    expect(areas).toEqual(
      [...allRoomGeometry({ ...m, elements: { ...m.elements } }, g.storeyId).values()].map((x) => x.area),
    );
    const wall = g.walls().find((w) => w.path.start.x === FIELD && w.path.end.x === FIELD);
    g.run('selection.move', { wallIds: [wall?.id], vector: { x: 200, y: 0 } });
    const now = g.editor.model;
    expect(allRooms(now).map((r) => roomInfo(now, r).area)).not.toEqual(areas);
    g.editor.undo();
    expect(allRooms(g.editor.model).map((r) => roomInfo(g.editor.model, r).area)).toEqual(areas);
  });

  it('fronta 26-2: změna vráceného seznamu nepokazí mezipaměť', () => {
    const m = wallGrid(2, 1).editor.model;
    allRoomGeometry(m).clear();
    expect(allRoomGeometry(m).size).toBe(2);
  });
});
