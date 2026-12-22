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
