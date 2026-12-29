// Deska podle stěn u přístavby (zkušební stavby 4-3): zeď 300 a nová zeď 465 za sebou se společným vnějším lícem,
// mezi domem a přístavbou zbytky vybourané zdi. Schod mezi zdmi na vnějším líci mizí, na jiné čáře zase vznikne.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { getSlab } from './queries.ts';

/** Dům 8 × 6 m (zeď 300), přístavba 4 × 6 m (zeď 465), ve společné zdi vybouraný otvor 3 m. */
function extension() {
  const f = fixture();
  const base = { storeyId: f.storeyId, referenceLine: 'opp-face' };
  const house = f.run('wall.rectangle', { ...base, typeId: f.type('Zdivo 300'), a: vec(0, 0), b: vec(8000, 6000), status: 'existing' }); // prettier-ignore
  const shared = house.find((id) => {
    const w = f.model.elements[id];
    return w?.category === 'wall' && w.path.start.x === 8000 && w.path.end.x === 8000;
  })!;
  const wall = (start: ReturnType<typeof vec>, end: ReturnType<typeof vec>) =>
    f.run('wall.create', { ...base, typeId: f.type('Obvodová zateplená 465'), path: { kind: 'line', start, end }, side: 'right', status: 'new' })[0]!; // prettier-ignore
  const south = wall(vec(8000, 0), vec(12000, 0));
  wall(vec(12000, 0), vec(12000, 6000));
  wall(vec(12000, 6000), vec(8000, 6000));
  f.run('wall.demolishPart', { wallId: shared, from: vec(8000, 1500), to: vec(8000, 4500) });
  const slab = (reference: string) =>
    f.run('slab.create', {
      storeyId: f.storeyId,
      typeId: Object.values(f.model.slabTypes)[0]!.id,
      walls: { loopOf: south, point: vec(10000, 100), reference },
      status: 'new',
    })[0]!;
  const outline = (id: string) =>
    getSlab(f.model, id)
      .outline.map((p) => `${Math.round(p.x)};${Math.round(p.y)}`)
      .sort();
  return { f, south, slab, outline };
}

describe('zkušební stavby 4-3: deska podle stěn přes zdi různé tloušťky', () => {
  it('po vnějším líci je jeden obdélník domu s přístavbou', () => {
    const { slab, outline } = extension();
    expect(outline(slab('outerFace'))).toEqual(
      ['0;0', '0;6000', '8000;0', '8000;6000', '12000;0', '12000;6000'].sort(),
    );
  });

  it('po ose má v napojení schod, ne šikmou hranu', () => {
    const { slab, outline } = extension();
    expect(outline(slab('axis'))).toEqual(
      ['150;150', '150;5850', '8000;150', '8000;233', '11768;233', '11768;5768', '8000;5768', '8000;5850'].sort(), // prettier-ignore
    );
  });

  it('schod vznikne, i když se zdi rozejdou až po založení desky', () => {
    const { f, south, slab } = extension();
    const id = slab('outerFace');
    f.run('wall.offset', { wallId: south, distance: -200 });
    const o = getSlab(f.model, id).outline;
    const slanted = o.filter((p, i) => {
      const q = o[(i + 1) % o.length]!;
      return Math.abs(p.x - q.x) > 1 && Math.abs(p.y - q.y) > 1;
    });
    expect(slanted).toEqual([]);
  });
});
