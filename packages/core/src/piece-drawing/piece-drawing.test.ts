// Výkres kusu nábytku (připomínka uživatele 2026-12-26): pohledy jen na kus, v osách kusu, bez druhé kopie v modelu.
import { describe, expect, it } from 'vitest';
import { cabinetAutoDims } from '../cabinet/section-dims.ts';
import type { Primitive } from '../drawing/primitives.ts';
import { vec } from '../geometry/index.ts';
import { checkIntegrity } from '../integrity/check.ts';
import { extensionBoards, slattedCounter } from '../samples/scenes-vykres-kusu.ts';
import { sectionDimPoints } from '../section-dim/points.ts';
import { sectionDimValue } from '../section-dim/points.ts';
import { drawSection } from '../section/draw.ts';
import { effectiveFrame, toFrame } from '../section/frame.ts';
import { SolidScene } from '../solids-3d/scene-solids.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';
import { pieceSections } from './names.ts';
import type { PieceViewSide } from './types.ts';

const P = 'připomínka 2026-12-26, výkres kusu';

/** Místnost, šikmý pult a vedle něj skříň. */
function room() {
  const f = fixture();
  f.line(vec(0, 0), vec(6000, 0));
  const id = slattedCounter(f as never);
  const [other] = f.run('cabinet.create', {
    ...{ storeyId: f.storeyId, point: vec(1200, 900), width: 900, height: 2000, depth: 500 },
  });
  return { f, id, other: other as string };
}

const viewOf = (f: Fixture, drawingId: string, side: PieceViewSide) => {
  const s = pieceSections(f.model, drawingId).find((x) => x.piece.side === side);
  if (!s) throw new Error(`Pohled ${side} chybí`);
  return s;
};

const own = (ps: readonly Primitive[]) => ps.filter((p) => p.source.elementId);
const points = (ps: readonly Primitive[]) =>
  ps.flatMap((p) => (p.kind === 'line' ? p.points : p.kind === 'text' ? [p.at] : p.polygon));
const box = (ps: readonly Primitive[]) => {
  const [xs, ys] = [points(ps).map((p) => p.x), points(ps).map((p) => p.y)];
  return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)].map(Math.round);
};
/** Kresba bez id, na desetiny mm; pořadí čar ani počáteční bod obrysu nerozhoduje. */
const shapeOf = (f: Fixture, id: string) =>
  drawSection(f.model, id)
    .primitives.map((p) => {
      const at = points([p]).map((q) => `${Math.round(q.x * 10) + 0},${Math.round(q.y * 10) + 0}`);
      return [p.kind, p.kind === 'text' ? p.text : '', ...[...new Set(at)].sort()].join(' ');
    })
    .sort();

describe('výkres kusu – pohledy', () => {
  it(`${P} 1: jedním příkazem vznikne půdorys, čelo, bok a řez, 3D na přání`, () => {
    const { f, id } = room();
    const [d] = f.run('pieceDrawing.create', { targetId: id, view3d: true });
    const views = pieceSections(f.model, d!);
    expect(views.map((s) => [s.piece.side, s.kind, s.name])).toEqual([
      ['top', 'elevation', 'V1 Výdejní pult – půdorys'],
      ['front', 'elevation', 'V1 Výdejní pult – čelo'],
      ['left', 'elevation', 'V1 Výdejní pult – bok zleva'],
      ['section', 'section', 'V1 Výdejní pult – řez A'],
    ]);
    const [v3] = Object.values(f.model.views3d).filter((v) => v.piece?.drawingId === d);
    expect([v3?.name, v3?.projection]).toEqual(['V1 Výdejní pult – 3D', 'axonometric']);
    expect(checkIntegrity(f.model)).toEqual([]);
  });

  it(`${P} 2: kreslí se jen kus, rovně podle jeho os a bez okolí`, () => {
    const { f, id, other } = room();
    const [d] = f.run('pieceDrawing.create', { targetId: id });
    for (const side of ['top', 'front', 'left', 'section'] as const) {
      const ps = drawSection(f.model, viewOf(f, d!, side).id).primitives;
      const ids = new Set(own(ps).map((p) => p.source.elementId));
      expect([side, ids.has(id), ids.has(other)]).toEqual([side, true, false]);
      expect([...ids].filter((x) => f.model.elements[x!])).toEqual([]);
    }
    const drawn = (side: PieceViewSide) =>
      box(
        drawSection(f.model, viewOf(f, d!, side).id).primitives.filter(
          (p) => p.source.elementId === id && p.kind === 'line' && /hrana|obrys/.test(p.source.role),
        ),
      );
    const [u0, u1, z0, z1] = drawn('front') as [number, number, number, number];
    expect([u1 - u0, z0, z1]).toEqual([2000, 0, 1023]);
    const [t0, t1, d0, d1] = drawn('top') as [number, number, number, number];
    expect([t1 - t0, d1 - d0, t0]).toEqual([2000, 700, u0]);
    const [l0, l1] = drawn('left') as [number, number];
    expect(l1 - l0).toBe(700);
  });

  it(`${P} 3: posun a otočení kusu v místnosti výkres ani jeho kóty a texty nezmění`, () => {
    const { f, id } = room();
    const [d] = f.run('pieceDrawing.create', { targetId: id, sides: ['top', 'front', 'left', 'section'] });
    const views = pieceSections(f.model, d!).map((s) => s.id);
    const front = viewOf(f, d!, 'front').id;
    f.run('draft.create', { sectionId: front, shape: { kind: 'text', at: vec(400, 1300), text: 'pult' } });
    const top = f.model.cabinets[id]!.boards[0]!.id;
    const edge = (side: string) => ({ kind: 'side', elementId: id, side, boardId: top });
    const [dim] = f.run('sectionDim.create', {
      sectionId: front,
      a: edge('left'),
      b: edge('right'),
      offset: -400,
    });
    const before = views.map((v) => shapeOf(f, v));
    f.run('cabinet.update', { cabinetId: id, position: vec(3100, 1700), angle: 75 });
    expect(views.map((v) => shapeOf(f, v))).toEqual(before);
    const s = f.model.sections[front]!;
    expect(sectionDimValue(f.model, s, f.model.sectionDims[dim!]!)).toBeCloseTo(2000, 6);
  });

  it(`${P} 3: kus je v modelu jednou a úprava v místnosti se ve výkresu projeví`, () => {
    const { f, id } = room();
    const count = Object.keys(f.model.cabinets).length;
    const [d] = f.run('pieceDrawing.create', { targetId: id });
    expect(Object.keys(f.model.cabinets)).toHaveLength(count);
    const plan = drawView(f.model, f.viewId).primitives.length;
    const before = shapeOf(f, viewOf(f, d!, 'front').id);
    const board = extensionBoards(f as never, id).at(-1);
    f.run('cabinet.setBoard', { cabinetId: id, boardId: board, length: 900 });
    expect(shapeOf(f, viewOf(f, d!, 'front').id)).not.toEqual(before);
    // Pohledy kusu nemají v půdorysu domu žádnou značku.
    f.run('pieceDrawing.delete', { drawingId: d });
    expect(drawView(f.model, f.viewId).primitives).toHaveLength(plan);
  });

  it(`${P} 4: výkres části ukazuje jen vybrané dílce a kótuje jen je`, () => {
    const { f, id } = room();
    const boards = extensionBoards(f as never, id);
    const [d] = f.run('pieceDrawing.create', { targetId: id, parts: [{ id, boards }], name: 'Nástavec' });
    const s = viewOf(f, d!, 'front');
    const g = effectiveFrame(f.model.sectionPresets, s);
    const lines = drawSection(f.model, s.id).primitives.filter((p) => p.source.elementId === id);
    const ys = points(lines).map((p) => p.y);
    expect([Math.min(...ys), Math.max(...ys)].map(Math.round)).toEqual([745, 1023]);
    const c = f.model.cabinets[id]!;
    const total = cabinetAutoDims(
      f.model,
      { ...c, boards: c.boards.filter((b) => boards.includes(b.id)) },
      g,
      s.scale,
    );
    expect(total.length).toBeGreaterThan(0);
    expect(s.name).toBe('Nástavec – čelo');
    // Výkres celého kusu je vedle něj samostatný.
    const [whole] = f.run('pieceDrawing.create', { targetId: id });
    expect(whole).not.toBe(d);
  });

  it(`${P} 5: stejný kus použitý víckrát má výkres jeden a u něj počet`, () => {
    const { f, other } = room();
    const [twin] = f.run('cabinet.create', {
      ...{ storeyId: f.storeyId, point: vec(4000, 2500), width: 900, height: 2000, depth: 500 },
    });
    const [d] = f.run('pieceDrawing.create', { targetId: other });
    const again = f.editor.execute('pieceDrawing.create', { targetId: twin });
    expect(again.ok && [again.created, again.output]).toEqual([[], { drawingId: d }]);
    const list = f.editor.query('pieceDrawing.list', { targetId: twin });
    expect(list.ok && list.data).toMatchObject([{ id: d, count: 2, targetId: other }]);
  });
});

describe('výkres kusu – smazání', () => {
  it(`${P} 6: smazaný kus předá výkres stejnému kusu, poslední ho vezme s sebou a program to řekne`, () => {
    const { f, other } = room();
    const [twin] = f.run('cabinet.create', {
      ...{ storeyId: f.storeyId, point: vec(4000, 2500), width: 900, height: 2000, depth: 500 },
    });
    const [d] = f.run('pieceDrawing.create', { targetId: other, view3d: true });
    f.run('pieceDrawing.place', { drawingId: d });
    const first = f.editor.execute('selection.delete', { cabinetIds: [other] });
    expect(first.ok && first.notes?.join()).toMatch(/patří teď dalšímu stejnému kusu/);
    expect(f.model.pieceDrawings[d!]?.targetId).toBe(twin);
    expect(checkIntegrity(f.model)).toEqual([]);
    const last = f.editor.execute('selection.delete', { cabinetIds: [twin] });
    expect(last.ok && last.notes?.join()).toMatch(/zanikl i výkres kusu/);
    expect([Object.keys(f.model.pieceDrawings), pieceSections(f.model, d!)]).toEqual([[], []]);
    expect(Object.values(f.model.sheets).flatMap((s) => s.drawings)).toEqual([]);
    expect(checkIntegrity(f.model)).toEqual([]);
    f.editor.undo();
    expect(pieceSections(f.model, d!)).toHaveLength(4);
  });
});

describe('výkres kusu – shora a řezy', () => {
  it(`${P} 1: kóta v půdorysu kusu měří hloubku dílce`, () => {
    const { f, id } = room();
    const [d] = f.run('pieceDrawing.create', { targetId: id });
    const s = viewOf(f, d!, 'top');
    const top = f.model.cabinets[id]!.boards[0]!.id;
    const edge = (e: string) => ({ kind: 'board', cabinetId: id, boardId: top, edge: e });
    const [dim] = f.run('sectionDim.create', {
      sectionId: s.id,
      a: edge('bottom'),
      b: edge('top'),
      offset: -200,
    });
    expect(sectionDimPoints(f.model, s, f.model.sectionDims[dim!]!)).not.toBeNull();
    expect(sectionDimValue(f.model, s, f.model.sectionDims[dim!]!)).toBeCloseTo(700, 6);
    const level = f.editor.execute('levelDim.create', { sectionId: s.id, ref: edge('top'), at: 0 });
    expect(!level.ok && level.error.message).toMatch(/shora výšky nejsou/);
  });

  it(`${P} 1: řezů smí být víc, polohu řezu mění jeden příkaz a značky jsou v čele i půdorysu`, () => {
    const { f, id } = room();
    const [d] = f.run('pieceDrawing.create', { targetId: id });
    f.run('pieceDrawing.addView', { drawingId: d, side: 'section', at: 300 });
    const plan = f.run('pieceDrawing.addView', { drawingId: d, side: 'sectionPlan', at: 400 })[0]!;
    const marks = pieceSections(f.model, d!).filter((s) => s.kind === 'section');
    expect(marks.map((s) => s.mark)).toEqual(['A', 'B', 'C']);
    const letters = (side: PieceViewSide) =>
      drawSection(f.model, viewOf(f, d!, side).id)
        .primitives.filter((p) => p.kind === 'text' && p.source.role === 'značka řezu')
        .map((p) => (p.kind === 'text' ? p.text : ''));
    expect(letters('front').sort()).toEqual(['A', 'A', 'B', 'B', 'C', 'C']);
    expect(letters('top').sort()).toEqual(['A', 'A', 'B', 'B']);
    f.run('pieceDrawing.setCut', { sectionId: plan, at: 700 });
    expect(f.model.sections[plan]?.piece?.plane).toBeCloseTo(700, 6);
    const far = f.editor.execute('pieceDrawing.setCut', { sectionId: plan, at: 5000 });
    expect(far.ok).toBe(false);
    const moved = f.editor.execute('section.move', { sectionId: plan, delta: vec(10, 0) });
    expect(!moved.ok && moved.error.message).toMatch(/pieceDrawing.setCut/);
  });

  it(`${P} 5: na list jdou pohledy najednou a zarovnané`, () => {
    const { f, id } = room();
    const [d] = f.run('pieceDrawing.create', { targetId: id });
    const [sheetId] = f.run('pieceDrawing.place', { drawingId: d });
    const at = (side: PieceViewSide) => {
      const s = viewOf(f, d!, side);
      const x = f.model.sheets[sheetId!]!.drawings.find((q) => q.source.id === s.id)!;
      return { x: x.at.x - x.anchor.x / s.scale, y: x.at.y - x.anchor.y / s.scale };
    };
    expect(at('front').y).toBeCloseTo(at('left').y, 6);
    expect(at('front').y).toBeCloseTo(at('section').y, 6);
    expect(at('top').x).toBeCloseTo(at('front').x, 6);
    expect(at('top').y).toBeLessThan(at('front').y);
    expect(at('left').x).toBeGreaterThan(at('front').x);
    const again = f.editor.execute('pieceDrawing.place', { drawingId: d, sheetId });
    expect(!again.ok && again.error.message).toMatch(/už na listu jsou/);
    // Svislice sedí: počátek kusu má v čele i v půdorysu stejné u.
    const u = (side: PieceViewSide) =>
      toFrame(effectiveFrame(f.model.sectionPresets, viewOf(f, d!, side)), f.model.cabinets[id]!.position).u;
    expect(u('front')).toBeCloseTo(u('top'), 6);
  });

  it(`${P} 2: 3D pohled výkresu ukáže jen kus, u výkresu části jen její dílce`, () => {
    const { f, id } = room();
    f.run('pieceDrawing.create', { targetId: id, sides: ['front'], view3d: true });
    const boards = extensionBoards(f as never, id);
    f.run('pieceDrawing.create', { targetId: id, parts: [{ id, boards }], sides: ['front'], view3d: true });
    const [whole, part] = Object.values(f.model.views3d)
      .filter((v) => v.piece)
      .map((v) => new SolidScene().solids(f.model, v));
    expect(new Set(whole?.map((x) => x.elementId))).toEqual(new Set([id]));
    expect(new Set(part?.map((x) => x.elementId))).toEqual(new Set([id]));
    expect(part?.length).toBeLessThan(whole?.length ?? 0);
  });

  it(`${P} 6: kóta k okraji celého kusu zanikne se smazaným kusem i v řezu domem`, () => {
    const { f, id, other } = room();
    const [cut] = f.run('section.create', { kind: 'section', points: [vec(-500, 800), vec(6500, 800)] });
    f.run('pieceDrawing.create', { targetId: id });
    f.run('pieceDrawing.create', { targetId: other });
    const front = viewOf(
      f,
      Object.values(f.model.pieceDrawings).find((d) => d.targetId === other)!.id,
      'front',
    ).id;
    const side = (edge: string) => ({ kind: 'side', elementId: other, side: edge });
    const dims = [front, cut].flatMap((sectionId) =>
      f.run('sectionDim.create', { sectionId, a: side('left'), b: side('right'), offset: -300 }),
    );
    expect(dims).toHaveLength(2);
    expect(checkIntegrity(f.model).filter((i) => i.severity === 'error')).toEqual([]);
    f.run('selection.delete', { cabinetIds: [other] });
    expect(dims.filter((d) => f.model.sectionDims[d])).toEqual([]);
    expect(checkIntegrity(f.model).filter((i) => i.severity === 'error')).toEqual([]);
  });
});
