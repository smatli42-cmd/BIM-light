// Průchod nábytkem 2 (2026-12-27): výdejní pult, ostrůvek, lavice v nice a skříň pod šikminou postavené myší.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { coverPieces } from './cover.ts';
import { cabinetFrame } from './frame.ts';
import { slopeFaces } from './slope.ts';
import { roundedContour } from './table-outline.ts';
import type { Cabinet } from './types.ts';

const P = 'průchod nábytkem 2';

function counter() {
  const f = fixture();
  const [id = ''] = f.run('cabinet.createFromTemplate', {
    ...{ template: 'counter', storeyId: f.storeyId, point: vec(0, 0) },
  });
  const c = () => f.model.cabinets[id] as Cabinet;
  const gen = (g: string) => c().boards.find((b) => b.gen === g)!;
  return { f, id, c, gen };
}

describe(`${P} / připomínka 2026-12-11 / 7: upravený dílec pultu jde se změnou korpusu`, () => {
  it(`${P}: deska se zaoblenými rohy a přesahem se natáhne s pultem, přesah i poloměr zůstanou`, () => {
    const { f, id, gen } = counter();
    const was = gen('kit:worktop');
    const size = { length: was.length + 100, width: was.width + 50 };
    f.run('cabinet.setBoard', { cabinetId: id, boardId: was.id, x: was.x - 50, ...size });
    const contour = roundedContour(size.length, size.width, 120);
    f.run('cabinet.setBoardOutline', { cabinetId: id, boardId: was.id, contour });
    const { width: W, depth: D } = { ...f.model.cabinets[id]!.corpus! };
    f.run('cabinet.setCorpus', { cabinetId: id, width: W + 400, depth: D + 60, height: 760 });
    const b = gen('kit:worktop');
    expect(b).toMatchObject({ locked: true, x: was.x - 50, z: 760 });
    expect([b.length, b.width]).toEqual([size.length + 400, size.width + 60]);
    const xs = b.outline!.points.map((p) => p.x).sort((a, c) => a - c);
    expect(xs.at(-1)! - xs[0]!).toBeCloseTo(size.length + 400, 3);
    expect(xs.find((x) => x > xs[0]! + 1)! - xs[0]!).toBeCloseTo(120, 3);
  });

  it(`${P}: dílec se zámkem uživatele (hold) stojí, změna přihrádek upravenou deskou nehne`, () => {
    const { f, id, gen, c } = counter();
    const top = gen('kit:worktop');
    f.run('cabinet.setBoard', { cabinetId: id, boardId: top.id, length: top.length + 100 });
    const own = gen('kit:worktop');
    f.run('cabinet.setCorpus', { cabinetId: id, plinth: c().corpus!.plinth });
    expect(gen('kit:worktop')).toEqual(own);
    f.run('cabinet.setBoard', { cabinetId: id, boardId: top.id, locked: true });
    f.run('cabinet.setCorpus', { cabinetId: id, width: c().corpus!.width + 400 });
    expect(gen('kit:worktop').length).toBe(own.length);
  });
});

it(`${P}: zaklopení šikminy nesahá nad dolištování, přířez je jen na šířku korpusu`, () => {
  const f = fixture();
  const box = { storeyId: f.storeyId, width: 1600, height: 2000, depth: 600 };
  const [id = ''] = f.run('cabinet.create', { ...box, point: vec(0, 0) });
  f.run('cabinet.setSlope', { cabinetId: id, low: 'back', height: 1500, angle: 40 });
  const cover = () => {
    const c = f.model.cabinets[id]!;
    return coverPieces(cabinetFrame(f.model, c), c, slopeFaces(f.model, c), 18).map((p) => p.length);
  };
  expect(cover()).toEqual([1600]);
  f.run('cabinet.setCorpus', { cabinetId: id, fillers: { left: 94 } });
  expect(f.model.cabinets[id]!.boards.some((b) => b.role === 'filler')).toBe(true);
  expect(cover()).toEqual([1600]);
});

it(`${P}: zrcadlení a otočení nenechá úhel 360° ani 390°`, () => {
  const f = fixture();
  const box = { storeyId: f.storeyId, width: 900, height: 850, depth: 560 };
  const [id = ''] = f.run('cabinet.create', { ...box, point: vec(0, 0) });
  const angle = () => f.model.cabinets[id]!.angle;
  f.run('selection.transform', { cabinetIds: [id], mirror: { a: vec(0, 0), b: vec(0, 1000) } });
  expect(Object.is(angle(), 0)).toBe(true);
  f.run('selection.transform', { cabinetIds: [id], rotate: { center: vec(0, 0), angleDeg: 350 } });
  f.run('selection.transform', { cabinetIds: [id], rotate: { center: vec(0, 0), angleDeg: 40 } });
  expect(angle()).toBeCloseTo(30);
});
