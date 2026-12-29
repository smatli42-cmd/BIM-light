// Revize 29. 12. 2026: tloušťka role, dělení čela s policemi v ručních výškách a míry kusů bez korpusu.
import { describe, expect, it } from 'vitest';
import { fixture } from '../testing/fixture.ts';

function piece(template: string, o: object = {}) {
  const f = fixture();
  const at = { storeyId: f.storeyId, point: { x: 0, y: 0 } };
  const cabinetId = f.run('cabinet.createFromTemplate', { template, ...at, ...o })[0] as string;
  const c = () => f.model.cabinets[cabinetId]!;
  const board = (gen: string) => c().boards.find((b) => b.gen === gen)!;
  const run = (name: string, p: object) => f.run(`cabinet.${name}`, { cabinetId, ...p });
  const why = (name: string, p: object) => {
    const r = f.editor.execute(`cabinet.${name}`, { cabinetId, ...p });
    return r.ok ? 'prošlo' : r.error.message;
  };
  const shelves = () =>
    c()
      .boards.filter((b) => b.gen?.startsWith('shelf:'))
      .map((b) => Math.round(b.z))
      .sort((a, b) => a - b);
  return { f, c, board, run, why, shelves };
}

describe('základ 10 / tloušťka role přepočítá celou skříň', () => {
  const sizes = { width: 800, height: 2000, depth: 600 };
  it('základ 10: silnější korpus zkrátí dno a posune pravý bok (řezný plán)', () => {
    const t = piece('doors', sizes);
    t.run('setRole', { role: 'carcass', thickness: 22 });
    expect(t.board('side-r').x).toBe(778);
    expect(t.board('bottom').length).toBe(756);
    t.f.editor.undo();
    expect(t.board('bottom').length).toBe(764);
  });

  it('základ 10: silnější dvířka a záda zkrátí hloubku dna', () => {
    const t = piece('doors', sizes);
    expect(t.board('bottom').width).toBe(564);
    t.run('setRole', { role: 'door', thickness: 22 });
    expect(t.board('bottom').width).toBe(560);
    const deep = t.board('bottom').width;
    const back = t.c().roles.back.thickness;
    t.run('setRole', { role: 'back', thickness: back + 5 });
    expect(t.board('bottom').width).toBe(deep - 5);
  });

  it('základ 10: tloušťka, se kterou skříň nejde postavit, se odmítne', () => {
    const t = piece('doors', sizes);
    expect(t.why('setRole', { role: 'carcass', thickness: 500 })).not.toBe('prošlo');
    expect(t.c().roles.carcass.thickness).toBe(18);
  });
});

describe('navrh-menu-nabytku / rozdělit jen dvířka: police v ručních výškách zůstanou stát', () => {
  const tall = () => {
    const t = piece('doors', { width: 800, height: 2000, depth: 600 });
    t.run('setSpace', { path: [], shelves: 0, front: 'door' });
    for (const z of [400, 700, 1500]) t.run('addInside', { kind: 'shelf', point: { x: 400, z } });
    return t;
  };
  for (const dir of ['rows', 'cols'])
    it(`navrh-menu-nabytku 3: splitSpace frontOnly ${dir} nechá police ve výškách`, () => {
      const t = tall();
      const was = t.shelves();
      expect(was).toHaveLength(3);
      t.run('splitSpace', { path: [], dir, frontOnly: true });
      expect([...new Set(t.shelves())]).toEqual(was);
      t.f.editor.undo();
      expect(t.shelves()).toEqual(was);
    });

  it('navrh-menu-nabytku 3: dvě desky korpusu (příčka) – police v obou sloupcích ve stejných výškách', () => {
    const t = tall();
    const was = t.shelves();
    t.run('splitSpace', { path: [], dir: 'cols' });
    expect(t.shelves()).toEqual(was.flatMap((z) => [z, z]));
  });

  it('navrh-menu-nabytku 3: krok „Rozdělit čelo“ police nezdvojí ani neposune', () => {
    const t = tall();
    const was = t.shelves();
    t.run('stepInside', { kind: 'frontSplit', paths: [[]] });
    expect(t.shelves()).toEqual(was);
    // Spodní díl má dvě police, horní jednu.
    const s = t.c().spaces!;
    expect(s.kind === 'split' && s.children.map((k) => k.kind === 'panel' && k.shelves)).toEqual([1, 2]);
  });
});

describe('základ 25 / míry kusu, které by ho zničily', () => {
  it('základ 25: z police na konzolích změna jedné míry neudělá výchozí skříň', () => {
    const t = piece('shelf-wall', { width: 1200 });
    const was = t.c();
    expect(t.why('setCorpus', { width: 1000 })).toMatch(/cabinet\.setKit/);
    expect(t.c()).toBe(was);
    t.run('setCorpus', { width: 600, height: 700, depth: 400 });
    expect(t.c().corpus).toMatchObject({ width: 600, height: 700, depth: 400 });
  });

  it('základ 25: setKit neudělá čelo nulové šířky', () => {
    const t = piece('doors', { width: 900 });
    t.run('setFrontsIndependent', { on: true });
    t.run('splitFront', { path: [], dir: 'cols', count: 3 });
    t.run('setFrontSize', { path: [0], size: 500 });
    const was = t.c();
    expect(t.why('setKit', { width: 420 })).not.toBe('prošlo');
    expect(t.c()).toBe(was);
  });
});
