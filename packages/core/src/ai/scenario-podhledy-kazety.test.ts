// AI scénář kazet (návrh podhledů P9): počátek rastru, počty kazet, svítidlo na střed kazety a vlastní akustická skladba jen
// JSON voláními nástrojů, stejný výsledek jako v panelu.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

interface Tiles {
  start: string;
  columns: number;
  rows: number;
  whole: number;
  cut: number;
}
interface Quantity {
  kind: string;
  text: string;
  count?: number;
}

describe('AI scénář: kazety v podhledu', () => {
  it('navrh-podhledy P9: rastr od rohu, výměry v kusech, svítidlo na střed kazety a děrovaná skladba', () => {
    const { ai, storeyId } = start();
    const typeId = must(ai.call<{ id: string }[]>('wallType.list')[0]).id;
    ai.call('wall.rectangle', { storeyId, typeId, a: { x: 0, y: 0 }, b: { x: 7800, y: 5600 } });
    const [roomId] = ai.call<string[]>('room.create', { storeyId, point: { x: 3000, y: 2500 } });
    const [ceilingId] = ai.call<string[]>('ceiling.create', { roomId, clearHeight: 2600, typeId: 'po5' });
    const tiles = () =>
      must(
        must(ai.call<{ levelList: { tiles?: Tiles }[] }>('ceiling.get', { ceilingId }).levelList[0]).tiles,
      );
    const before = tiles();
    expect(before.start).toBe('center');

    ai.call('ceiling.updateLevel', { ceilingId, levelId: 'base', gridStart: 'corner' });
    const after = tiles();
    expect(after.start).toBe('corner');
    expect(after.whole).toBeGreaterThanOrEqual(before.whole);
    const counts = ai
      .call<Quantity[]>('ceiling.quantities', { ceilingId })
      .filter((q) => q.kind === 'tile')
      .map((q) => q.count);
    expect(counts).toEqual([after.whole, after.cut].filter(Boolean));

    const add = (x: number) =>
      must(
        ai.call<string[]>('ceiling.addFixture', {
          ...{ storeyId, kind: 'spot', point: { x, y: 2500 }, tile: true },
        })[0],
      );
    const ids = [add(2000), add(3200)];
    const xs = ai
      .call<{ id: string; point: { x: number } }[]>('ceiling.fixtures', { ceilingId })
      .filter((f) => ids.includes(f.id))
      .map((f) => f.point.x);
    expect(Math.abs((xs[1] ?? 0) - (xs[0] ?? 0))).toBeCloseTo(1200, 0);

    const [own] = ai.call<string[]>('ceilingType.create', {
      from: 'po1',
      name: 'Akustický 12/25',
      panel: { kind: 'perforated', hole: 12, pitch: 25 },
    });
    ai.call('ceiling.update', { ceilingIds: [ceilingId], typeId: own });
    const kinds = ai.call<Quantity[]>('ceiling.quantities', { ceilingId }).map((q) => q.kind);
    expect(kinds).not.toContain('tile');
  });
});
