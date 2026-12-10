// Nábytek N1b – úchopy dílce (navrh-nabytek-na-miru 4, N1; základ 25: pohne se uchopená hrana).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { boardEdges, boardGripPoint, dragBoardEdge, moveBoardBy } from './board-edit.ts';
import type { Cabinet } from './types.ts';

const N = 'navrh-nabytek N1b / úchopy dílce';

function scene(angle = 0) {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(1000, 1000),
    angle,
    width: 800,
    height: 2000,
    depth: 600,
    shelves: 1,
  });
  const c = f.model.cabinets[id as string] as Cabinet;
  return { f, c, shelf: c.boards.find((b) => b.name === 'police 1')! };
}

describe(N, () => {
  it(`${N} 1: tažení pravé hrany police změní délku, levá hrana stojí; levá hrana posune začátek`, () => {
    const { f, c, shelf } = scene();
    const g = boardGripPoint(f.model, c, shelf, 'x1');
    const r = dragBoardEdge(f.model, c, shelf, 'x1', { x: g.x - 100, y: g.y });
    expect([r.x, r.length]).toEqual([shelf.x, shelf.length - 100]);
    const l = dragBoardEdge(f.model, c, shelf, 'x0', { x: 1000 + shelf.x + 50, y: g.y });
    expect([l.x, l.x + l.length]).toEqual([shelf.x + 50, shelf.x + shelf.length]);
    // Přes protější hranu nejde – zůstane nejmenší rozměr.
    expect(dragBoardEdge(f.model, c, shelf, 'x1', { x: 0, y: g.y }).length).toBe(1);
  });

  it(`${N} 2: svislý příčný dílec (bok) má úchopy jen do hloubky; posun v natočené skříni jde po jejích osách`, () => {
    const { f, c, shelf } = scene(90);
    const side = c.boards.find((b) => b.orientation === 'side')!;
    expect(boardEdges(side)).toEqual(['y0', 'y1']);
    // Skříň otočená o 90°: osa x skříně míří v půdorysu nahoru (+y).
    const moved = moveBoardBy(f.model, c, shelf, { x: 0, y: 30 });
    expect([moved.x, moved.y]).toEqual([shelf.x + 30, shelf.y]);
  });
});
