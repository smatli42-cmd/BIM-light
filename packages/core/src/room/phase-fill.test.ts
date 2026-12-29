// Zanikající místnost ve výkresu bourání (zkušební stavby 2026-12-29, nález 2-5): žlutá výplň patří bourané hmotě.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';

describe('zkušební stavby 2-5: místnost se stavem bourání', () => {
  it('ve fázi Bourací práce má žluté razítko, ale prostor se nevybarví; vlastní barva zůstane', () => {
    const f = fixture();
    const typeId = f.type('Zdivo 300');
    f.run('wall.rectangle', {
      storeyId: f.storeyId,
      typeId,
      a: vec(0, 0),
      b: vec(4000, 4000),
      status: 'existing',
    });
    const [roomId = ''] = f.run('room.create', {
      storeyId: f.storeyId,
      point: vec(2000, 2000),
      status: 'demolished',
    });
    const filter = Object.values(f.model.display.overrideCombinations).find(
      (c) => c.name === 'Fáze – bourací práce',
    );
    const drawn = (role: string) =>
      drawView(f.model, f.viewId).primitives.filter(
        (p) => p.source?.elementId === roomId && p.source.role === role,
      );
    const [plain] = drawn('číslo místnosti');
    f.run('view.setPhaseFilter', { viewId: f.viewId, filterId: filter?.id });
    expect(drawn('výplň místnosti')).toEqual([]);
    const [yellow] = drawn('číslo místnosti');
    expect(yellow?.kind === 'text' && plain?.kind === 'text' && yellow.color !== plain.color).toBe(true);
    f.run('room.update', { roomId, color: '#c8e4f2' });
    expect(drawn('výplň místnosti')).toMatchObject([{ color: '#c8e4f2' }]);
  });
});
