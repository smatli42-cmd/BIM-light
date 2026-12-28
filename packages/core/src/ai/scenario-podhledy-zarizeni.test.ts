// AI scénář zařízení v podhledu (návrh podhledů P7): řada bodovek na přesné míry, závěsné svítidlo a výustka jen JSON
// voláními nástrojů, stejný výsledek jako v panelu.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

interface FixtureRow {
  id: string;
  kind: string;
  point: { x: number; y: number };
  clear: number;
  row: string[];
}

describe('AI scénář: zařízení v podhledu', () => {
  it('navrh-podhledy P7: řada bodovek na přesné míry, závěsné svítidlo, výustka a smazání', () => {
    const { ai, storeyId } = start();
    const typeId = must(ai.call<{ id: string }[]>('wallType.list')[0]).id;
    ai.call('wall.rectangle', { storeyId, typeId, a: { x: 0, y: 0 }, b: { x: 4600, y: 5600 } });
    const [roomId] = ai.call<string[]>('room.create', { storeyId, point: { x: 2300, y: 2500 } });
    const [ceilingId] = ai.call<string[]>('ceiling.create', { roomId, clearHeight: 2600 });

    const row = ai.call<string[]>('ceiling.arrayFixtures', {
      storeyId,
      point: { x: 1000, y: 2800 },
      count: 4,
    });
    const read = (fixtureIds: string[]) =>
      ai.call<Record<string, number>>('ceiling.fixtureRow', { fixtureIds });
    const { length = 0 } = read(row);
    ai.call('ceiling.setFixtureRow', { fixtureIds: row, side: 800, spacing: 1200 });
    expect(read(row)).toMatchObject({ count: 4, side: 800, spacing: 1200, edge: (length - 3600) / 2 });
    const more = ai.call<string[]>('ceiling.setFixtureRow', { fixtureIds: row, rows: 2 });
    expect(more).toHaveLength(4);

    ai.call('ceiling.addFixture', { storeyId, kind: 'pendant', point: { x: 2300, y: 2800 }, hang: 1000 });
    const [vent] = ai.call<string[]>('ceiling.addFixture', {
      storeyId,
      kind: 'vent',
      point: { x: 2300, y: 700 },
    });
    ai.call('ceiling.updateFixture', { fixtureIds: [vent], axis: true, width: 900 });
    const list = () => ai.call<FixtureRow[]>('ceiling.fixtures', { ceilingId });
    expect(list()).toHaveLength(10);
    expect(list().find((f) => f.kind === 'pendant')?.clear).toBe(1600);
    expect(list().find((f) => f.id === row[0])?.row).toHaveLength(8);

    ai.call('electro.delete', { elementIds: [...row, ...more] });
    expect(
      list()
        .map((f) => f.kind)
        .sort(),
    ).toEqual(['pendant', 'vent']);
  });
});
