// Řídicí kóty, tah hran a nástroj Na plochu (navrh-atyp-nabytek-2 kap. 5 A1, akceptační list A1a–c).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { dimSegments } from './dim-anchors.ts';
import { boardBox } from './frame.ts';
import type { Board, Cabinet } from './types.ts';

const P = 'navrh-atyp-nabytek-2 / A1';

function cab(split = false) {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    ...{ width: 1000, height: 2000, depth: 600 },
  });
  const cid = id as string;
  if (split) f.run('cabinet.splitSpace', { cabinetId: cid, path: [], dir: 'cols' });
  const c = () => f.model.cabinets[cid] as Cabinet;
  const sides = () => c().boards.filter((b) => b.orientation === 'side' && b.role === 'carcass');
  const left = () => sides().sort((a, b) => a.x - b.x)[0] as Board;
  const board = (bid: string) => c().boards.find((b) => b.id === bid) as Board;
  /** Ruční police v levé části na výšce z (x od 118, délka 400). */
  const shelf = (z: number) => {
    f.run('cabinet.addBoard', {
      cabinetId: cid,
      role: 'shelfFixed',
      orientation: 'flat',
      ...{ x: 118, y: 0, z, length: 400, width: 500 },
    });
    return (c().boards.at(-1) as Board).id;
  };
  return { f, id: cid, c, left, board, shelf, sides };
}

describe(`${P}a – řídicí kóty`, () => {
  it(`${P}a příklad 1: kóta od levého boku k levé hraně police se drží police po posunu tahem`, () => {
    const { f, id, c, left, board, shelf } = cab();
    const s = shelf(800);
    const l = left();
    f.run('cabinet.addDim', {
      cabinetId: id,
      view: 'front',
      points: [vec(0, 900), vec(118, 805)],
      offset: 200,
      attach: true,
    });
    const d = c().dims?.[0];
    expect(d?.anchors).toEqual([
      { board: l.id, edge: 'x0' },
      { board: s, edge: 'x0' },
    ]);
    f.run('cabinet.setBoard', { cabinetId: id, boardId: s, x: board(s).x + 100 });
    expect(dimSegments(c(), c().dims![0]!)![0]!.value).toBe(218);
  });

  it(`${P}a příklad 2: vybraná police, číslo 118 → 450 posune polici, bok stojí; jeden krok Zpět`, () => {
    const { f, id, left, board, shelf } = cab();
    const s = shelf(800);
    const l = left();
    const [dimId] = f.run('cabinet.addDim', {
      cabinetId: id,
      view: 'front',
      points: [vec(0, 900), vec(118, 805)],
      offset: 200,
      attach: true,
    });
    f.run('cabinet.setDimValue', { cabinetId: id, dimId, segment: 0, value: 450, move: s });
    expect(board(s).x).toBe(450);
    expect(left().x).toBe(l.x);
    f.editor.undo();
    expect(board(s).x).toBe(118);
  });

  it(`${P}a bez výběru: dva konce u dílců → „Vyberte dílec“; neznámý dílec chyba`, () => {
    const { f, id, shelf } = cab();
    shelf(800);
    const [dimId] = f.run('cabinet.addDim', {
      cabinetId: id,
      view: 'front',
      points: [vec(0, 900), vec(118, 805)],
      offset: 200,
      attach: true,
    });
    const r = f.editor.execute('cabinet.setDimValue', { cabinetId: id, dimId, value: 300 });
    expect(r.ok ? '' : r.error.message).toMatch(/Vyberte dílec/);
    const bad = f.editor.execute('cabinet.setDimValue', { cabinetId: id, dimId, value: 300, move: 'd99' });
    expect(bad.ok).toBe(false);
  });

  it(`${P}a příklad 3: kóta bok – příčka, vybraná příčka → mění se šířka přihrádky, příčka bez zámku`, () => {
    const { f, id, c, left, sides } = cab(true);
    const bar = sides().find((b) => b.gen?.startsWith('bar:')) as Board;
    const x1 = boardBox(left()).x + boardBox(left()).dx;
    const [dimId] = f.run('cabinet.addDim', {
      cabinetId: id,
      view: 'front',
      points: [vec(x1, 1000), vec(bar.x, 1000)],
      offset: 300,
      anchors: [
        { board: left().id, edge: 'x1' },
        { board: bar.id, edge: 'x0' },
      ],
    });
    f.run('cabinet.setDimValue', { cabinetId: id, dimId, value: 300, move: bar.id });
    const now = c().boards.find((b) => b.id === bar.id) as Board;
    expect(now.x - x1).toBe(300);
    expect(now.locked).toBeUndefined();
    expect(dimSegments(c(), c().dims![0]!)![0]!.value).toBe(300);
  });

  it(`${P}a příklad 4: zamčená kóta mezi policemi – posun spodní posune i horní`, () => {
    const { f, id, board, shelf } = cab();
    const [a, b] = [shelf(600), shelf(1000)];
    const [dimId] = f.run('cabinet.addDim', {
      cabinetId: id,
      view: 'front',
      points: [vec(300, 618), vec(300, 1000)],
      offset: 300,
      anchors: [
        { board: a, edge: 'z1' },
        { board: b, edge: 'z0' },
      ],
    });
    f.run('cabinet.lockDim', { cabinetId: id, dimId, segment: 0, locked: true });
    f.run('cabinet.setBoard', { cabinetId: id, boardId: a, z: 700 });
    expect(board(b).z).toBe(1100);
    // Zamčený úsek nejde přepsat.
    const r = f.editor.execute('cabinet.setDimValue', { cabinetId: id, dimId, value: 500, move: b });
    expect(r.ok).toBe(false);
  });

  it(`${P}a zámek: cyklus vazeb = hláška a nic se nezmění`, () => {
    const { f, id, c, shelf } = cab();
    const [a, b] = [shelf(600), shelf(1000)];
    const pts = [vec(300, 618), vec(300, 1000)];
    const anchors = [
      { board: a, edge: 'z1' },
      { board: b, edge: 'z0' },
    ];
    const [k1] = f.run('cabinet.addDim', { cabinetId: id, view: 'front', points: pts, offset: 300, anchors });
    f.run('cabinet.lockDim', { cabinetId: id, dimId: k1, locked: true });
    // Druhá kóta stejných dílců: přepsat ji = posunout b, ale zámek by táhl a → rozpor.
    const [k2] = f.run('cabinet.addDim', { cabinetId: id, view: 'front', points: pts, offset: 500, anchors });
    const before = c();
    const r = f.editor.execute('cabinet.setDimValue', { cabinetId: id, dimId: k2, value: 500, move: b });
    expect(r.ok ? '' : r.error.message).toMatch(/kruh/);
    expect(c()).toBe(before);
  });

  it(`${P}a příklad 5: smazaná police → kóta k ní zmizí, kóta k volnému bodu zůstane`, () => {
    const { f, id, c, shelf } = cab();
    const s = shelf(800);
    f.run('cabinet.addDim', {
      cabinetId: id,
      view: 'front',
      points: [vec(0, 900), vec(118, 805)],
      offset: 200,
      attach: true,
    });
    f.run('cabinet.addDim', {
      cabinetId: id,
      view: 'front',
      points: [vec(-50, 0), vec(-50, 300)],
      offset: 10,
    });
    f.run('cabinet.deleteBoards', { cabinetId: id, boardIds: [s] });
    expect(c().dims?.map((d) => d.anchors ?? null)).toEqual([null]);
  });
});

describe(`${P}b – tah hrany`, () => {
  it(`${P}b příklad 7: hrana x1 police na 600 – protější hrana stojí, dílec z přihrádek se zamkne`, () => {
    const { f, id, board, shelf } = cab();
    const s = shelf(800);
    f.run('cabinet.setBoardEdge', { cabinetId: id, boardId: s, edge: 'x1', value: 718 });
    expect([board(s).x, board(s).length]).toEqual([118, 600]);
    const r = f.editor.execute('cabinet.setBoardEdge', { cabinetId: id, boardId: s, edge: 'x1', value: 100 });
    expect(r.ok).toBe(false);
  });
});

describe(`${P}c – Na plochu`, () => {
  it(`${P}c příklad 10: Rozdělit bočnici ve výšce 1 200 → dva dílce 0–1 200 a 1 200–konec`, () => {
    const { f, id, c, left } = cab();
    const l = left();
    const top = l.z + l.width;
    const [nid] = f.run('cabinet.splitBoard', { cabinetId: id, boardId: l.id, axis: 'z', at: 1200 });
    const a = c().boards.find((b) => b.id === l.id) as Board;
    const b = c().boards.find((x) => x.id === nid) as Board;
    expect([a.z, a.z + a.width, b.z, b.z + b.width]).toEqual([l.z, 1200, 1200, top]);
    expect([b.role, b.gen, a.locked]).toEqual([l.role, undefined, true]);
  });

  it(`${P}c příklad 11: Přidat desku na bočnici → police k nejbližší příčce, tloušťka role police`, () => {
    const { f, id, c, left, sides } = cab(true);
    const l = left();
    const bar = sides().find((b) => b.gen?.startsWith('bar:')) as Board;
    const [nid] = f.run('cabinet.addBoardAt', {
      cabinetId: id,
      boardId: l.id,
      point: { x: l.x + l.thickness, y: 200, z: 1000 },
    });
    const n = c().boards.find((b) => b.id === nid) as Board;
    const back = c().boards.find((b) => b.role === 'back') as Board;
    expect(n.role).toBe('shelfFixed');
    expect(n.orientation).toBe('flat');
    expect(n.thickness).toBe(c().roles.shelfFixed.thickness);
    expect([n.x, n.x + n.length]).toEqual([l.x + l.thickness, bar.x]);
    expect(n.y + n.width).toBeLessThanOrEqual(back.y);
    expect(n.z + n.thickness / 2).toBe(1000);
  });

  it(`${P}c deska ve volném prostoru = 400 mm; na dno → příčka`, () => {
    const { f, id, c } = cab();
    const bottom = c().boards.find((b) => b.orientation === 'flat' && b.role === 'carcass') as Board;
    const [nid] = f.run('cabinet.addBoardAt', {
      cabinetId: id,
      boardId: bottom.id,
      point: { x: 500, y: 200, z: bottom.z + bottom.thickness },
    });
    const n = c().boards.find((b) => b.id === nid) as Board;
    expect([n.role, n.orientation]).toEqual(['carcass', 'side']);
    const [free] = f.run('cabinet.addBoardAt', {
      cabinetId: id,
      boardId: nid as string,
      point: { x: n.x + n.thickness, y: 200, z: 2500 },
      orientation: 'flat',
    });
    const fb = c().boards.find((b) => b.id === free) as Board;
    expect(fb.length).toBe(400);
  });
});
