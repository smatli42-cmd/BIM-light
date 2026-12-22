// Kopie typu s přiřazením kusů a nový typ střešního okna (docs/maketa-editor-typu.md, pravidla 6 a 7).
import { describe, expect, it } from 'vitest';
import { vec } from '../../geometry/index.ts';
import { fixture, room } from '../../testing/fixture.ts';

const M = 'maketa-editor-typu';

function setup() {
  const f = fixture();
  const walls = room(f, 9000, 4000);
  const place = (x: number) =>
    f.run('window.place', { wallId: walls[1], template: 'okno-1k', center: vec(x, 4000) });
  const [a, typeId] = place(1500) as [string, string];
  const [b] = place(4500) as [string];
  const [c] = place(7500) as [string];
  const typeIdOf = (id: string) => f.model.openings[id]?.fill?.typeId;
  return { f, walls, typeId, a, b, c, typeIdOf };
}

describe(`${M}: kopie typu okna`, () => {
  it(`${M} / 6: vybrané kusy přejdou na kopii O2, ostatní zůstanou; jedno Zpět vrátí obojí`, () => {
    const { f, typeId, a, b, c, typeIdOf } = setup();
    const [copy] = f.run('windowType.duplicate', { typeId, openingIds: [a, b] });
    expect(f.model.windowTypes[copy as string]?.mark).toBe('O2');
    expect([a, b, c].map(typeIdOf)).toEqual([copy, copy, typeId]);
    f.run('windowType.update', { typeId: copy, width: 1200 });
    expect([a, b, c].map((id) => f.model.openings[id]?.width)).toEqual([1200, 1200, 900]);
    f.editor.undo();
    f.editor.undo();
    expect(f.model.windowTypes[copy as string]).toBeUndefined();
    expect([a, b, c].map(typeIdOf)).toEqual([typeId, typeId, typeId]);
  });

  it(`${M} / 6: bez kusů jen založí kopii; cizí kus příkaz odmítne`, () => {
    const { f, walls, typeId, a, typeIdOf } = setup();
    f.run('windowType.duplicate', { typeId });
    expect(typeIdOf(a)).toBe(typeId);
    const [door] = f.run('window.place', { wallId: walls[0], template: 'dvere-1k', offset: 1000 });
    const r = f.editor.execute('windowType.duplicate', { typeId, openingIds: [door] });
    expect(r.ok ? '' : r.error.message).toMatch(/není kus typu O1/);
  });

  it(`${M} / 6: střešní okno ve střeše přejde na kopii stejně`, () => {
    const { f } = setup();
    const [roofId] = f.run('roof.create', {
      storeyId: f.storeyId,
      typeId: Object.values(f.model.roofTypes)[0]?.id,
      rect: { a: vec(0, 0), b: vec(9000, 4000) },
      shape: 'gable',
      slope: 40,
    });
    const at = { roofId, point: vec(3000, 1000), template: 'stresni-kyvne-78x118' };
    const [win, typeId] = f.run('roofWindow.place', at) as [string, string];
    const [copy] = f.run('windowType.duplicate', { typeId, openingIds: [win] });
    expect(f.model.slabOpenings[win]?.fill?.typeId).toBe(copy);
  });

  it(`${M} / 7: nový typ jde založit i ze šablony střešního okna`, () => {
    const { f } = setup();
    const [id] = f.run('windowType.create', { template: 'stresni-vylez-66x118' });
    expect(f.model.windowTypes[id as string]).toMatchObject({ mark: 'O2', roof: { exit: true } });
  });

  it(`${M} / 9.5: ostění střešního okna nahoře a dole jde měnit po jednom`, () => {
    const { f } = setup();
    const [typeId] = f.run('windowType.create', { template: 'stresni-kyvne-78x118' });
    f.run('windowType.update', { typeId, roof: { reveal: { bottom: 'normal' } } });
    expect(f.model.windowTypes[typeId as string]?.roof?.reveal).toEqual({
      top: 'horizontal',
      bottom: 'normal',
    });
  });
});
