// Revize nábytku 2026-12-24 (docs/revize/2026-12-24-nabytek.md, RN-55 až RN-58): vazby na zaniklý dílec,
// přestavba stolu, posun rohu desky stolu a předměty na dílci.
import { describe, expect, it } from 'vitest';
import { bentPath } from '../../cabinet/bent-board.ts';
import { fixture } from '../../testing/fixture.ts';

function cabinet() {
  const f = fixture();
  const id = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: { x: 0, y: 0 },
    width: 600,
    height: 870,
    depth: 560,
    plinth: 100,
  })[0] as string;
  const c = () => f.model.cabinets[id]!;
  const board = (p: object) =>
    f.run('cabinet.addBoard', { cabinetId: id, role: 'panel', x: 0, length: 2000, width: 800, ...p })[0];
  return { f, id, c, board };
}

function table() {
  const f = fixture();
  const params = { storeyId: f.storeyId, point: { x: 0, y: 0 }, width: 1600, depth: 800, height: 750 };
  const id = f.run('cabinet.createTable', params)[0] as string;
  const c = () => f.model.cabinets[id]!;
  const top = () => c().boards.find((b) => b.gen === 'table:top')!;
  const hole = () =>
    f.run('cutout.add', { cabinetId: id, boardId: top().id, shape: 'circle', x: 400, y: 300, width: 60 });
  const pullLeft = () =>
    f.run('cabinet.setBoardEdge', { cabinetId: id, boardId: top().id, edge: 'x0', value: -200 });
  return { f, id, c, top, hole, pullLeft };
}

describe('revize nábytku / RN-55: vazby zaniklého dílce', () => {
  it('nový dílec nepřevezme kótu a kování police, která zanikla přestavbou', () => {
    const { f, id, c, board } = cabinet();
    f.run('cabinet.setSpace', { cabinetId: id, path: [], shelves: 1 });
    const shelf = c().boards.find((b) => b.gen?.startsWith('shelf'))!;
    f.run('cabinet.addFitting', { cabinetId: id, kind: 'bracket', host: shelf.id });
    const points = [
      { x: 10, y: 0 },
      { x: 10, y: shelf.z },
    ];
    const anchors = [null, { board: shelf.id, edge: 'z0' }];
    f.run('cabinet.addDim', { cabinetId: id, view: 'front', points, offset: -100, anchors });
    f.run('cabinet.setSpace', { cabinetId: id, path: [], shelves: 0 });
    board({ orientation: 'flat', y: 0, z: 900 });
    expect(c().fittings).toEqual([]);
    expect(c().dims).toEqual([]);
  });

  it('lamely na smazaném dílci zmizí s ním', () => {
    const { f, id, c, board } = cabinet();
    const d = board({ orientation: 'front', y: -50, z: 0 });
    f.run('cabinet.addSlats', { cabinetId: id, host: { kind: 'board', id: d } });
    f.run('cabinet.deleteBoards', { cabinetId: id, boardIds: [d] });
    expect(c().slatClads).toBeUndefined();
  });

  it('ohýbaná deska podle obrysu smazaného dílce zůstane na místě', () => {
    const { f, id, c, board } = cabinet();
    const d = board({ orientation: 'flat', y: 0, z: 900 });
    const follow = { boardId: d, from: 0, to: 1, offset: 25 };
    f.run('cabinet.addBentBoard', { cabinetId: id, follow, z: 100, height: 700 });
    f.run('cabinet.setBoard', { cabinetId: id, boardId: d, x: 1000 });
    const path = () => bentPath(c(), c().bentBoards![0]!).points;
    const before = path();
    f.run('cabinet.deleteBoards', { cabinetId: id, boardIds: [d] });
    expect(path()).toEqual(before);
    expect(c().bentBoards?.[0]?.follow).toBeUndefined();
  });
});

describe('revize nábytku / RN-56: přestavba stolu nezahodí ruční práci', () => {
  it('deska drží výřez, název a materiál, noha materiál', () => {
    const { f, id, c, top, hole } = table();
    const materialId = Object.keys(f.model.materials)[0]!;
    hole();
    f.run('cabinet.setBoard', { cabinetId: id, boardId: top().id, name: 'Deska dub', materialId });
    const partId = c().profileParts![0]!.id;
    f.run('cabinet.setProfilePart', { cabinetId: id, partId, materialId, locked: false });
    f.run('cabinet.setTable', { cabinetId: id, height: 740 });
    expect(top().cutouts).toHaveLength(1);
    expect(top()).toMatchObject({ name: 'Deska dub', materialId });
    expect(c().profileParts![0]).toMatchObject({ materialId });
  });
});

describe('revize nábytku / RN-57: tah levé hrany stolu (základ 25)', () => {
  it('volná kóta a výřez desky stojí v půdorysu', () => {
    const { f, id, c, top, hole, pullLeft } = table();
    const points = [
      { x: 100, y: 0 },
      { x: 900, y: 0 },
    ];
    f.run('cabinet.addDim', { cabinetId: id, view: 'plan', points, offset: -200 });
    hole();
    pullLeft();
    expect(c().position.x).toBe(-200);
    expect(c().position.x + c().dims![0]!.points[0]!.x).toBe(100);
    expect(c().position.x + top().x + top().cutouts![0]!.x).toBe(400);
  });

  it('průchodka na desce stolu stojí i s výřezem', () => {
    const { f, id, c, top, pullLeft } = table();
    const mount = { kind: 'face', host: { board: [id, top().id] }, u: 400, v: 300 };
    const itemId = f.run('item.place', { storeyId: f.storeyId, template: 'grommet', mount })[0] as string;
    pullLeft();
    const m = f.model.items[itemId]!.mount as { u: number; v: number };
    expect([c().position.x + top().x + m.u, m.v]).toEqual([400, 300]);
    expect(c().position.x + top().x + top().cutouts![0]!.x).toBe(400);
  });
});

describe('revize nábytku / RN-58: předmět na dílci stojí, když se posune roh dílce', () => {
  const outline = {
    points: [
      { x: 100, y: 0 },
      { x: 1600, y: 0 },
      { x: 1600, y: 700 },
      { x: 200, y: 700 },
      { x: 100, y: 600 },
    ],
    bulges: [0, 0, 0, 0, 0],
  };
  it.each([
    ['cabinet.setBoardEdge', { edge: 'x0', value: 100 }],
    ['cabinet.setBoardOutline', { contour: outline }],
  ])('%s', (name, params) => {
    const f = fixture();
    const top = { storeyId: f.storeyId, point: { x: 0, y: 0 }, elevation: 700, width: 1600, depth: 700 };
    const id = f.run('cabinet.createTop', top)[0] as string;
    const b = () => f.model.cabinets[id]!.boards[0]!;
    const mount = { kind: 'face', host: { board: [id, b().id] }, u: 400, v: 300 };
    const itemId = f.run('item.place', { storeyId: f.storeyId, template: 'grommet', mount })[0] as string;
    f.run(name, { cabinetId: id, boardId: b().id, ...params });
    const m = f.model.items[itemId]!.mount as { u: number; v: number };
    expect([b().x + m.u, b().y + m.v]).toEqual([400, 300]);
    expect(b().x + b().cutouts![0]!.x).toBe(400);
  });
});
