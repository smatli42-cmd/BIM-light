// Kóty v řezu na hrany dílců zaniknou se smazanou skříní, ať ji smaže kterýkoli příkaz (základ 7).
import { describe, expect, it } from 'vitest';
import { fixture } from '../testing/fixture.ts';

describe('základ 7 / fronta 06-3: smazaná skříň a kóty v řezu', () => {
  it('základ 7 / fronta 06-3: selection.delete skříně smaže kótu na hranu jejího dílce', () => {
    const f = fixture();
    const [cab] = f.run('cabinet.create', {
      storeyId: f.storeyId,
      point: { x: 1000, y: 0 },
      width: 600,
      height: 720,
      depth: 560,
    });
    const [sec] = f.run('section.create', {
      start: { x: -500, y: -1000 },
      end: { x: 3000, y: -1000 },
      direction: 'left',
      kind: 'elevation',
    });
    const boards = f.model.cabinets[cab!]!.boards.filter((b) => b.orientation === 'side');
    const ref = (i: number) => ({ kind: 'side', elementId: cab, boardId: boards[i]!.id, side: 'axis' });
    f.run('sectionDim.create', { sectionId: sec, a: ref(0), b: ref(1), offset: 2300 });
    expect(Object.keys(f.model.sectionDims)).toHaveLength(1);
    f.run('selection.delete', { cabinetIds: [cab] });
    expect(f.model.sectionDims).toEqual({});
  });
});

describe('revize 2026-12-24 RD-79: výšková kóta v půdorysu na dílci skříně', () => {
  it('RD-79: ubraná police vezme i svou výškovou kótu, ostatní zůstanou', () => {
    const f = fixture();
    const [cabinetId = ''] = f.run('cabinet.create', {
      storeyId: f.storeyId,
      point: { x: 1000, y: 0 },
      width: 600,
      height: 720,
      depth: 560,
    });
    f.run('cabinet.setSpace', { cabinetId, path: [], shelves: 1 });
    const boards = f.model.cabinets[cabinetId]?.boards ?? [];
    const shelf = boards.find((b) => b.gen?.startsWith('shelf'));
    const side = boards.find((b) => b.orientation === 'side');
    const mark = (boardId: string | undefined, x: number) =>
      f.run('planLevelDim.create', {
        storeyId: f.storeyId,
        point: { x, y: -500 },
        ref: { kind: 'board', cabinetId, boardId, edge: 'top' },
      })[0];
    mark(shelf?.id, 1000);
    const kept = mark(side?.id, 2000);
    f.run('cabinet.setSpace', { cabinetId, path: [], shelves: 0 });
    expect(Object.keys(f.model.planLevelDims)).toEqual([kept]);
  });
});
