import { describe, expect, it } from 'vitest';
import { vec } from '../../geometry/index.ts';
import { fixture, type Fixture } from '../../testing/fixture.ts';

const T = 'návrhy 12-30 / A15';
/** Obdélník 6 × 6 m: nahoře dvě místnosti, dole jedna přes celou šířku. */
function house(f: Fixture, storeyId = f.storeyId) {
  f.run('wall.rectangle', { storeyId, typeId: f.type('Zdivo 300'), a: vec(0, 0), b: vec(6000, 6000) });
  const partition = { storeyId, typeId: f.type('Příčka 100'), referenceLine: 'axis' };
  f.line(vec(0, 3000), vec(6000, 3000), partition);
  f.line(vec(3000, 3000), vec(3000, 6000), partition);
  const add = (x: number, y: number, number: string, extra = {}) =>
    f.run('room.create', { storeyId, point: vec(x, y), number, ...extra })[0]!;
  return { add };
}
const numbers = (f: Fixture, ids: string[]) => ids.map((id) => f.model.rooms[id]!.number);

describe(T, () => {
  it(`${T}: 1.07, 1.05, 1.01 dostanou čísla po řádcích zleva shora, jeden krok Zpět`, () => {
    const f = fixture();
    const { add } = house(f);
    const ids = [add(1000, 5000, '1.07'), add(5000, 5000, '1.05'), add(1000, 1000, '1.01')];
    const before = f.model;
    f.run('room.renumber', { storeyId: f.storeyId });
    expect(numbers(f, ids)).toEqual(['1.01', '1.02', '1.03']);
    f.editor.undo();
    expect(f.model).toEqual(before);
  });

  it(`${T}: jen vybrané podlaží, začátek jde zadat, obsazené číslo se přeskočí`, () => {
    const f = fixture();
    const { add } = house(f);
    const ids = [add(1000, 5000, 'a'), add(5000, 5000, 'b'), add(1000, 1000, 'c')];
    const up = f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 })[0]!;
    const other = house(f, up).add(1000, 1000, '1.11');
    f.run('room.renumber', { storeyId: f.storeyId, start: '1.09' });
    expect(numbers(f, [...ids, other])).toEqual(['1.09', '1.10', '1.12', '1.11']);
    f.run('room.renumber', { storeyId: f.storeyId, start: '1A.8' });
    expect(numbers(f, ids)).toEqual(['1A.8', '1A.9', '1A.10']);
    expect(() => f.run('room.renumber', { storeyId: f.storeyId, start: 'přízemí' })).toThrow(/číslicí/);
  });

  it(`${T}: bouraná místnost na stejném místě má jiné číslo a je až na konci řady`, () => {
    const f = fixture();
    const { add } = house(f);
    const old = add(1000, 5000, '1.01', { status: 'demolished' });
    const ids = [add(1000, 5000, '1.01'), add(5000, 5000, '1.01')];
    f.run('room.renumber', { storeyId: f.storeyId });
    expect(numbers(f, [...ids, old])).toEqual(['1.01', '1.02', '1.03']);
  });

  it(`${T}: výkres místnosti má v názvu nové číslo, vlastní název zůstane`, () => {
    const f = fixture();
    const { add } = house(f);
    const roomId = add(1000, 5000, '1.05', { name: 'Kuchyně' });
    const [a] = f.run('roomElevation.create', { roomId });
    const [b] = f.run('roomElevation.create', { roomId, name: 'Obklad' });
    f.run('room.renumber', { storeyId: f.storeyId });
    const name = (id = '') => f.model.roomElevations[id]!.name;
    expect(name(a)).toMatch(/^1\.01 Kuchyně/);
    expect(name(b)).toBe('Obklad');
  });

  it(`${T}: prázdné podlaží se odmítne s vysvětlením`, () => {
    const f = fixture();
    expect(() => f.run('room.renumber', { storeyId: f.storeyId })).toThrow(/nejsou místnosti/);
  });
});
