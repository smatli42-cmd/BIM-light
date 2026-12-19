// Nezávislá čela (navrh-atyp-nabytek-2 kap. 5 A2 příklady 4–7, 3.8, Rozhodl Code 7; akceptační list
// docs/STAV-nabytek-atyp.md A2).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { frontProblems } from './front-checks.ts';
import { glazingOf } from './glazing.ts';
import { cabinetHandles } from './handles.ts';
import type { Board, Cabinet } from './types.ts';

const P = 'navrh-atyp-nabytek-2 / A2';

/** Skříň se dvěma přihrádkami 600 + 400 (světlost), korpus 18 mm, dvířka v obou. */
function twoSpaces() {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    ...{ width: 1054, height: 2000, depth: 600, plinth: 0, shelves: 2, doors: 1 },
  });
  const cid = id as string;
  f.run('cabinet.splitSpace', { cabinetId: cid, path: [], dir: 'cols' });
  f.run('cabinet.setSpaceSize', { cabinetId: cid, path: [0], size: 600 });
  const c = () => f.model.cabinets[cid] as Cabinet;
  const doors = () =>
    c()
      .boards.filter((b) => b.role === 'door')
      .sort((a, b) => a.x - b.x);
  const bar = () => c().boards.find((b) => b.gen?.startsWith('bar:')) as Board;
  return { f, id: cid, c, doors, bar };
}

describe(`${P} – nezávislá čela`, () => {
  it(`${P}: zapnutí zkopíruje dnešní čela (stejné obrysy, pant), klíče face:`, () => {
    const { f, id, doors } = twoSpaces();
    const before = doors().map((b) => [b.x, b.length, b.z, b.width, b.hinge]);
    f.run('cabinet.setFrontsIndependent', { cabinetId: id, on: true });
    expect(doors().map((b) => [b.x, b.length, b.z, b.width, b.hinge])).toEqual(before);
    expect(doors().every((b) => b.gen?.startsWith('face:'))).toBe(true);
  });

  it(`${P} příklad 4: čelo na 3 stejná dvířka – příčka stojí, spáry 3 mm, hláška pant na příčce chybí`, () => {
    const { f, id, doors, bar } = twoSpaces();
    const x0 = bar().x;
    f.run('cabinet.setFrontsIndependent', { cabinetId: id, on: true });
    f.run('cabinet.mergeFront', { cabinetId: id, path: [0] });
    const r = f.editor.execute('cabinet.splitFront', { cabinetId: id, path: [], dir: 'cols', count: 3 });
    expect(bar().x).toBe(x0);
    const d = doors();
    expect(d).toHaveLength(3);
    const w = (1054 - 2 * 3) / 3;
    for (const b of d) expect(b.length).toBeCloseTo(w, 6);
    expect((d[1] as Board).x - ((d[0] as Board).x + (d[0] as Board).length)).toBeCloseTo(3, 6);
    expect(r.ok && r.notes?.some((n) => n.includes('pant na příčce chybí'))).toBe(true);
    expect(r.ok && r.notes?.some((n) => n.includes('dvířka přes příčku'))).toBe(true);
  });

  it(`${P} příklad 5: zásuvky přes dvě přihrádky → hláška, výsuv podle přihrádky s větším překryvem`, () => {
    const { f, id, c } = twoSpaces();
    f.run('cabinet.setFrontsIndependent', { cabinetId: id, on: true });
    f.run('cabinet.mergeFront', { cabinetId: id, path: [0] });
    f.run('cabinet.splitFront', { cabinetId: id, path: [], dir: 'rows' });
    f.run('cabinet.setFrontSize', { cabinetId: id, path: [1], size: 600 });
    f.run('cabinet.setFront', { cabinetId: id, path: [1], front: 'drawers', drawers: 3 });
    expect(frontProblems(c())).toContain('Čelo 2: zásuvky přes 2 přihrádky – výsuv podle přihrádky 1');
    const boxes = c().boards.filter((b) => b.role === 'drawerBox' && b.orientation === 'side');
    expect(boxes.length).toBe(6);
    // Korpusy zásuvek v levé přihrádce (světlost 18–618).
    for (const b of boxes) expect(b.x >= 18 && b.x + b.thickness <= 618).toBe(true);
    // Přihrádka se zásuvkami nemá police, pravá police má.
    const shelves = c().boards.filter((b) => b.role === 'shelfAdjustable');
    expect(shelves.every((b) => b.x > 618)).toBe(true);
  });

  it(`${P} příklad 6: vypnutí vrátí čela podle přihrádek`, () => {
    const { f, id, c, doors } = twoSpaces();
    const before = doors().map((b) => [b.x, b.length]);
    f.run('cabinet.setFrontsIndependent', { cabinetId: id, on: true });
    f.run('cabinet.splitFront', { cabinetId: id, path: [0], dir: 'rows' });
    f.run('cabinet.setFrontsIndependent', { cabinetId: id, on: false });
    expect(c().fronts).toBeUndefined();
    expect(doors().map((b) => [b.x, b.length])).toEqual(before);
    expect(doors().every((b) => b.gen?.startsWith('front:'))).toBe(true);
  });

  it(`${P}: tah hrany dvířek posune spáru čel – soused se zmenší, příčka stojí, bez zámku`, () => {
    const { f, id, doors, bar } = twoSpaces();
    f.run('cabinet.setFrontsIndependent', { cabinetId: id, on: true });
    const x0 = bar().x;
    const [a, b] = doors() as [Board, Board];
    f.run('cabinet.setBoardEdge', { cabinetId: id, boardId: a.id, edge: 'x1', value: a.x + a.length + 50 });
    const [a2, b2] = doors() as [Board, Board];
    expect(a2.length).toBeCloseTo(a.length + 50, 6);
    expect(b2.length).toBeCloseTo(b.length - 50, 6);
    expect(a2.locked).toBeUndefined();
    expect(bar().x).toBe(x0);
  });

  it(`${P}: řídicí kóta k hraně dvířek posune spáru čel (jeden krok Zpět)`, () => {
    const { f, id, c, doors } = twoSpaces();
    f.run('cabinet.setFrontsIndependent', { cabinetId: id, on: true });
    const a = doors()[0] as Board;
    f.run('cabinet.addDim', {
      cabinetId: id,
      view: 'front',
      points: [vec(0, 2100), vec(a.length, 2100)],
      offset: 100,
      anchors: [null, { board: a.id, edge: 'x1' }],
    });
    const dimId = c().dims![0]!.id;
    f.run('cabinet.setDimValue', { cabinetId: id, dimId, value: 500, move: a.id });
    expect((doors()[0] as Board).length).toBeCloseTo(500, 6);
    f.editor.undo();
    expect((doors()[0] as Board).length).toBeCloseTo(a.length, 6);
  });

  it(`${P}: druh pantu, úchytka a prosklení v poli čel fungují`, () => {
    const { f, id, c, doors } = twoSpaces();
    f.run('cabinet.setFrontsIndependent', { cabinetId: id, on: true });
    f.run('cabinet.setFront', {
      cabinetId: id,
      path: [0],
      overlay: 'inset',
      handle: { template: 'handleBar', params: { length: 128 } },
    });
    const d = doors()[0] as Board;
    expect(d.x).toBe(18 + 3);
    expect(d.overlay).toBe('inset');
    expect(cabinetHandles(c(), f.model).some((h) => h.frontId === d.id)).toBe(true);
    f.run('cabinet.setHandle', { cabinetId: id, path: [0], fronts: true, place: 'top' });
    f.run('cabinet.setGlazing', { cabinetId: id, path: [1], fronts: true, kind: 'frame' });
    expect(glazingOf(c(), doors()[1] as Board)?.kind).toBe('frame');
    f.run('cabinet.setFront', { cabinetId: id, path: [1], hinge: 'right' });
    expect((doors()[1] as Board).hinge).toBe('right');
  });

  it(`${P}: bez zapnutých nezávislých čel příkazy čel radí zapnout`, () => {
    const { f, id } = twoSpaces();
    const r = f.editor.execute('cabinet.splitFront', { cabinetId: id, path: [], dir: 'cols' });
    expect(!r.ok && r.error.message).toContain('cabinet.setFrontsIndependent');
  });
});
