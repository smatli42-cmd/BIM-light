// Připomínka uživatele k náhledu A1 (2026-12-15) / 1 druhé kolo: dílce přitažené k posunutému dílci se natáhnou.
// Police přidané k boku končí na líci příčky; posun příčky (myší, číslem kóty, tahem hrany) je prodlouží /
// zkrátí, mezera nevznikne. Jedna akce = jeden krok Zpět.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { boardBox } from './frame.ts';
import type { Board, Cabinet } from './types.ts';

const P = 'připomínka uživatele A1 2026-12-15 / přitažené dílce';

function scene() {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    ...{ width: 1200, height: 2000, depth: 600 },
  });
  const cid = id as string;
  f.run('cabinet.splitSpace', { cabinetId: cid, path: [], dir: 'cols' });
  const c = () => f.model.cabinets[cid] as Cabinet;
  const sides = () =>
    c()
      .boards.filter((b) => b.orientation === 'side')
      .sort((a, b) => a.x - b.x);
  const [bokL, bar, bokR] = sides() as [Board, Board, Board];
  const add = (host: Board, x: number) =>
    f.run('cabinet.addBoardAt', {
      cabinetId: cid,
      boardId: host.id,
      point: { x, y: 200, z: 900 },
    })[0] as string;
  const left = add(bokL, bokL.x + bokL.thickness);
  const right = add(bokR, bokR.x);
  const box = (id: string) => boardBox(c().boards.find((b) => b.id === id)!);
  const barId = bar.id;
  const face = () => box(barId);
  return { f, cid, c, left, right, box, barId, face };
}

/** Police vlevo končí na levém líci příčky, police vpravo začíná na pravém. */
function attached(s: ReturnType<typeof scene>) {
  const b = s.face();
  expect(s.box(s.left).x + s.box(s.left).dx).toBeCloseTo(b.x, 1);
  expect(s.box(s.right).x).toBeCloseTo(b.x + b.dx, 1);
}

describe(P, () => {
  it(`${P}: police jsou na začátku přitažené k příčce z obou stran`, () => {
    attached(scene());
  });

  it(`${P}: posun příčky myší (velikost přihrádky) o 100 mm natáhne levou a zkrátí pravou polici`, () => {
    const s = scene();
    const [l0, r0, x0] = [s.box(s.left).dx, s.box(s.right).dx, s.face().x];
    const inner = x0 - s.box(s.left).x;
    s.f.run('cabinet.setSpaceSize', { cabinetId: s.cid, path: [0], size: inner + 100 });
    expect(s.face().x).toBeCloseTo(x0 + 100, 1);
    attached(s);
    expect(s.box(s.left).dx).toBeCloseTo(l0 + 100, 1);
    expect(s.box(s.right).dx).toBeCloseTo(r0 - 100, 1);
  });

  it(`${P}: číslo řídicí kóty bok–příčka posune příčku a police jdou s ní, jeden krok Zpět`, () => {
    const s = scene();
    const bok = s
      .c()
      .boards.filter((b) => b.orientation === 'side')
      .sort((a, b) => a.x - b.x)[0]!;
    const z = 1500;
    const [d] = s.f.run('cabinet.addDim', {
      cabinetId: s.cid,
      view: 'front',
      points: [vec(bok.x + bok.thickness, z), vec(s.face().x, z)],
      offset: 300,
      attach: true,
    });
    const v0 = s.face().x - bok.x - bok.thickness;
    const before = s.f.model;
    s.f.run('cabinet.setDimValue', { cabinetId: s.cid, dimId: d as string, value: v0 + 100, move: s.barId });
    expect(s.face().x - bok.x - bok.thickness).toBeCloseTo(v0 + 100, 0);
    attached(s);
    s.f.editor.undo();
    expect(s.f.model).toBe(before);
  });

  it(`${P}: posun ruční příčky (cabinet.setBoard) o 100 mm táhne police z obou stran`, () => {
    const s = scene();
    s.f.run('cabinet.setBoard', { cabinetId: s.cid, boardId: s.barId, locked: true });
    const x = s.face().x;
    s.f.run('cabinet.setBoard', { cabinetId: s.cid, boardId: s.barId, x: x + 100 });
    expect(s.face().x).toBe(x + 100);
    attached(s);
  });

  it(`${P}: tah hrany police (ne líce) příčku nehýbe`, () => {
    const s = scene();
    const x = s.face().x;
    s.f.run('cabinet.setBoardEdge', { cabinetId: s.cid, boardId: s.left, edge: 'x1', value: x - 50 });
    expect(s.face().x).toBe(x);
  });

  it(`${P}: police zkrácená pod 50 mm = hláška a nic se nezmění`, () => {
    const s = scene();
    s.f.run('cabinet.setBoard', { cabinetId: s.cid, boardId: s.barId, locked: true });
    const before = s.f.model;
    const x = s.face().x;
    const r = s.box(s.right);
    expect(() =>
      s.f.run('cabinet.setBoard', { cabinetId: s.cid, boardId: s.barId, x: x + r.dx - 20 }),
    ).toThrow(/50 mm/);
    expect(s.f.model).toBe(before);
  });

  it(`kontrola rozdílu A1 2. kolo: úzká lišta (šířka 40 mm) se natáhne bez hlášky`, () => {
    const s = scene();
    s.f.run('cabinet.setBoard', { cabinetId: s.cid, boardId: s.left, width: 40 });
    s.f.run('cabinet.setBoard', { cabinetId: s.cid, boardId: s.barId, locked: true });
    const x = s.face().x;
    s.f.run('cabinet.setBoard', { cabinetId: s.cid, boardId: s.barId, x: x + 100 });
    attached(s);
  });

  it(`kontrola rozdílu A1 2. kolo: otvor, který by po zkrácení vypadl z dílce = hláška, nic se nezmění`, () => {
    const s = scene();
    const r = s.box(s.right);
    s.f.run('cutout.add', {
      cabinetId: s.cid,
      boardId: s.right,
      x: 40,
      y: 100,
      width: 40,
      depth: 40,
      radius: 0,
    });
    s.f.run('cabinet.setBoard', { cabinetId: s.cid, boardId: s.barId, locked: true });
    const before = s.f.model;
    expect(() =>
      s.f.run('cabinet.setBoard', {
        cabinetId: s.cid,
        boardId: s.barId,
        x: s.face().x + Math.min(100, r.dx - 60),
      }),
    ).toThrow(/otvor/i);
    expect(s.f.model).toBe(before);
  });

  it('fronta-nalezu-2 AT-4: police přitažená k příčce i zamčená kótou k ní se posune celá, druhá se zkrátí', () => {
    const s = scene();
    s.f.run('cabinet.setBoard', { cabinetId: s.cid, boardId: s.barId, locked: true });
    const [bar, left, right] = [s.face(), s.box(s.left), s.box(s.right)];
    const [dimId] = s.f.run('cabinet.addDim', {
      ...{ cabinetId: s.cid, view: 'front', offset: 200 },
      points: [vec(left.x, 900), vec(bar.x, 900)],
      anchors: [
        { board: s.left, edge: 'x0' },
        { board: s.barId, edge: 'x0' },
      ],
    });
    s.f.run('cabinet.lockDim', { cabinetId: s.cid, dimId, segment: 0, locked: true });
    s.f.run('cabinet.setBoard', { cabinetId: s.cid, boardId: s.barId, x: bar.x + 100 });
    expect([s.box(s.left).x, s.box(s.left).dx]).toEqual([left.x + 100, left.dx]);
    expect(s.box(s.right).dx).toBeCloseTo(right.dx - 100, 1);
    attached(s);
  });
});
