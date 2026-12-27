// Slučování přihrádek (připomínka uživatele 2026-12-27): sloučí se jen vybrané sousední přihrádky a smazaná příčka
// nebo pevná police přihrádky sloučí také; dělení bez desky zůstává jako samostatná volba.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { checkIntegrity } from '../integrity/check.ts';
import { fixture } from '../testing/fixture.ts';
import { laidSpaces } from './spaces.ts';
import type { Cabinet, CabinetSpace } from './types.ts';

const P = 'připomínka 2026-12-27 / sloučit přihrádky';

/** Skříň R1 z ukázky rychle-skladani: 2 000 × 2 200, dvě příčky krokem = 643 / 643 / 643. */
function r1(steps: readonly string[] = ['divider', 'divider']) {
  const f = fixture();
  const size = { width: 2000, height: 2200, depth: 600, plinth: 80, shelves: 0, doors: 0 };
  const [id] = f.run('cabinet.create', { storeyId: f.storeyId, point: vec(0, 0), ...size }) as [string];
  for (const kind of steps) f.run('cabinet.stepInside', { cabinetId: id, kind });
  const c = () => f.model.cabinets[id] as Cabinet;
  const spaces = () => laidSpaces(c()).spaces;
  const widths = () => spaces().map((s) => Math.round(s.rect.x1 - s.rect.x0));
  const heights = () => spaces().map((s) => Math.round(s.rect.z1 - s.rect.z0));
  const bars = () => c().boards.filter((b) => b.gen?.startsWith('bar:'));
  const run = (name: string, p: object = {}) => f.run(name, { cabinetId: id, ...p });
  const err = (name: string, p: object) => {
    const r = f.editor.execute(name, { cabinetId: id, ...p });
    return r.ok ? '' : r.error.message;
  };
  return { f, id, c, spaces, widths, heights, bars, run, err };
}

describe(`${P} 1: jen vybrané`, () => {
  it(`${P} 1: levá a prostřední ze tří dají 1303 / 643, třetí a její příčka zůstanou`, () => {
    const s = r1();
    expect(s.widths()).toEqual([643, 643, 643]);
    const right = s.bars()[1]!;
    s.run('cabinet.joinSpaces', { paths: [[0], [1]] });
    expect(s.widths()).toEqual([1303, 643]);
    expect(s.bars().map((b) => [b.id, Math.round(b.x)])).toEqual([[right.id, Math.round(right.x)]]);
    s.f.editor.undo();
    expect(s.widths()).toEqual([643, 643, 643]);
  });

  it(`${P} 1: na pořadí výběru nezáleží, tři vybrané se slijí v jednu a příkaz vrátí její cestu`, () => {
    const s = r1(['divider', 'divider', 'divider']);
    const r = s.f.editor.execute('cabinet.joinSpaces', { cabinetId: s.id, paths: [[3], [1], [2]] });
    expect(r.ok && r.output).toEqual({ paths: [[1]] });
    expect(s.widths()).toHaveLength(2);
  });

  it(`${P} 1: nesousední a jediná přihrádka se odmítne srozumitelně a nic se nezmění`, () => {
    const s = r1();
    expect(s.err('cabinet.joinSpaces', { paths: [[0], [2]] })).toMatch(/nesousedí/);
    expect(s.err('cabinet.joinSpaces', { paths: [[0]] })).toMatch(/aspoň dvě/);
    expect(s.err('cabinet.joinSpaces', {})).toMatch(/boardId, nebo paths/);
    s.run('cabinet.splitSpace', { path: [0], dir: 'rows', count: 2 });
    // Horní půlka prvního sloupce nesousedí s druhým celou stranou.
    expect(s.err('cabinet.joinSpaces', { paths: [[0, 1], [1]] })).toMatch(/celou stranou/);
    expect(s.spaces()).toHaveLength(4);
  });

  it(`${P} 1: mřížka 2 × 2 celá vybraná je jedna přihrádka, dvě oddělené dvojice zůstanou dvě`, () => {
    const s = r1(['divider']);
    for (const i of [0, 1]) s.run('cabinet.splitSpace', { path: [i], dir: 'rows', count: 3 });
    const pairs = [
      [0, 0],
      [0, 1],
      [1, 1],
      [1, 2],
    ];
    s.run('cabinet.joinSpaces', { paths: pairs });
    expect(s.spaces()).toHaveLength(4);
    s.run('cabinet.joinSpaces', { paths: [[0], [1]] });
    expect(s.spaces()).toHaveLength(1);
  });
});

describe(`${P} 2: smazaná příčka`, () => {
  it(`${P} 2: Delete příčky dá stejnou skříň jako Sloučit přes ni, 1303 / 643`, () => {
    const [a, b] = [r1(), r1()];
    for (const s of [a, b]) {
      s.run('cabinet.setSpace', { path: [0], front: 'door', shelves: 2 });
      s.run('cabinet.setSpace', { path: [1], front: 'door', hinge: 'right', shelves: 1 });
    }
    a.run('cabinet.deleteBoards', { boardIds: [a.bars()[0]!.id] });
    b.run('cabinet.joinSpaces', { boardId: b.bars()[0]!.id });
    expect(a.widths()).toEqual([1303, 643]);
    expect(JSON.stringify(a.c().boards)).toBe(JSON.stringify(b.c().boards));
    expect((a.spaces()[0]!.panel as CabinetSpace).front).toBe('doors');
    expect(checkIntegrity(a.f.model)).toEqual([]);
    a.run('cabinet.setCorpus', { width: 2200 });
    expect(a.widths()).toHaveLength(2);
    a.f.editor.undo();
    a.f.editor.undo();
    expect(a.widths()).toEqual([643, 643, 643]);
  });

  it(`${P} 2: pevná police také; obě příčky naráz i s nastavitelnou policí jsou jeden krok Zpět`, () => {
    const s = r1(['fixedShelf']);
    s.run('cabinet.deleteBoards', { boardIds: [s.bars()[0]!.id] });
    expect(s.heights()).toHaveLength(1);
    const d = r1();
    d.run('cabinet.setSpace', { path: [2], shelves: 1 });
    const shelf = d.c().boards.find((b) => b.role === 'shelfAdjustable')!;
    d.run('cabinet.deleteBoards', { boardIds: [...d.bars().map((b) => b.id), shelf.id] });
    expect(d.widths()).toHaveLength(1);
    d.f.editor.undo();
    expect(d.widths()).toHaveLength(3);
  });

  it(`${P} 2: příčka mezi policemi po obou stranách – program řekne proč; i s policemi ji smaže`, () => {
    const s = r1(['divider']);
    for (const i of [0, 1]) s.run('cabinet.splitSpace', { path: [i], dir: 'rows', count: 2 });
    const wall = s.bars().find((b) => b.orientation === 'side')!;
    expect(s.err('cabinet.deleteBoards', { boardIds: [wall.id] })).toMatch(/Odebrat jen desku/);
    s.run('cabinet.deleteBoards', { boardIds: s.bars().map((b) => b.id) });
    expect(s.spaces()).toHaveLength(1);
  });

  it(`${P} 2: sloučení uvnitř sloupce nechá příčku vedle i s kováním`, () => {
    const s = r1(['divider']);
    const wall = s.bars()[0]!;
    s.run('cabinet.splitSpace', { path: [0], dir: 'rows', count: 2 });
    s.run('cabinet.addFitting', { kind: 'hook', host: wall.id });
    s.run('cabinet.joinSpaces', {
      paths: [
        [0, 0],
        [0, 1],
      ],
    });
    expect(s.bars().map((b) => b.id)).toEqual([wall.id]);
    expect(s.c().fittings).toHaveLength(1);
  });

  it(`${P} 2: jen deska (keepSpaces) nechá přihrádky rozdělené a jdou potom sloučit výběrem`, () => {
    const s = r1();
    s.run('cabinet.deleteBoards', { boardIds: [s.bars()[0]!.id], keepSpaces: true });
    expect([s.bars().length, s.widths()]).toEqual([1, [643, 643, 643]]);
    s.run('cabinet.joinSpaces', { paths: [[0], [1]] });
    expect([s.bars().length, s.widths()]).toEqual([1, [1303, 643]]);
  });

  it(`${P} 2: pevná police smazaná s nastavitelnou policí pod ní i nad ní: smazaná se nevrátí`, () => {
    for (const from of [0, 1]) {
      const s = r1(['fixedShelf']);
      for (const i of [0, 1]) s.run('cabinet.setSpace', { path: [i], shelves: 2 });
      const shelves = () => s.c().boards.filter((b) => b.role === 'shelfAdjustable');
      const one = shelves().find((b) => b.gen?.startsWith(`shelf:${from}:`))!;
      s.run('cabinet.deleteBoards', { boardIds: [s.bars()[0]!.id, one.id] });
      expect([from, s.spaces().length, shelves().length]).toEqual([from, 1, 3]);
    }
  });

  it(`${P} 2: dříve smazaná police se sloučením nevrátí`, () => {
    const s = r1(['fixedShelf']);
    s.run('cabinet.setSpace', { path: [1], shelves: 2 });
    const one = s.c().boards.find((b) => b.role === 'shelfAdjustable')!;
    s.run('cabinet.deleteBoards', { boardIds: [one.id] });
    s.run('cabinet.joinSpaces', { boardId: s.bars()[0]!.id });
    expect(s.c().boards.filter((b) => b.role === 'shelfAdjustable')).toHaveLength(1);
  });

  it(`${P} 2: ze zdvojené příčky zmizí jen smazaná deska, s oběma i dělení`, () => {
    const s = r1(['divider']);
    s.run('cabinet.doubleBar', { path: [], double: true });
    const [one, two] = s.bars();
    s.run('cabinet.deleteBoards', { boardIds: [one!.id] });
    expect([s.bars().map((b) => b.id), s.spaces().length]).toEqual([[two!.id], 2]);
    s.run('cabinet.deleteBoards', { boardIds: [two!.id] });
    expect([s.bars().length, s.spaces().length]).toEqual([0, 1]);
  });
});
