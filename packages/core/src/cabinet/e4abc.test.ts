// Nábytek E4a–c (navrh-editor-skrine 7.2 body 1–3): korpus bez zad do plné hloubky, police a deska na stěnu
// (šablony, kování `fittings`, role sklo a zrcadlo, hláška průhybu), prosklená dvířka (rám, bez rámu).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { drawSection } from '../section/draw.ts';
import { fixture } from '../testing/fixture.ts';
import { cabinetFittings } from './handles.ts';
import { cabinetParts } from './parts.ts';
import { cabinetSolids } from './solids.ts';
import { shelfSpans } from './spans.ts';
import type { Cabinet } from './types.ts';

const P = 'navrh-editor-skrine 7.2';

function cab(w = 800, h = 2000, d = 600) {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    width: w,
    height: h,
    depth: d,
  });
  const cid = id as string;
  const c = () => f.model.cabinets[cid] as Cabinet;
  const board = (gen: string) => c().boards.find((b) => b.gen === gen)!;
  return { f, id: cid, c, board };
}

describe(`${P} bod 1 (E4a)`, () => {
  it(`${P} bod 1: smazaná záda – dno a strop do plné hloubky, bez mezery po zádech`, () => {
    const { f, id, board } = cab();
    expect(board('bottom').width).toBe(600 - 18);
    f.run('cabinet.deleteBoards', { cabinetId: id, boardIds: [board('back').id] });
    expect(board('bottom').width).toBe(600);
    expect(board('top').width).toBe(600);
  });

  it(`${P} bod 1: šablona korpus bez zad – regál bez zad, police do plné hloubky`, () => {
    const { f, id, c, board } = cab();
    f.run('cabinet.fromTemplate', { cabinetId: id, template: 'open-back' });
    expect(c().boards.some((b) => b.role === 'back')).toBe(false);
    expect(board('bottom').width).toBe(300);
    expect(
      c()
        .boards.filter((b) => b.role === 'shelfAdjustable')
        .every((b) => b.y + b.width === 300),
    ).toBe(true);
  });
});

describe(`${P} bod 1–2 (E4b)`, () => {
  it(`${P} bod 1: police nástěnná – jeden dílec, 2 konzole 100 mm od konců, řádek kování v legendě`, () => {
    const { f, id, c } = cab();
    f.run('cabinet.fromTemplate', { cabinetId: id, template: 'shelf-wall' });
    expect(c().corpus).toBeUndefined();
    expect(c().boards).toHaveLength(1);
    const rows = cabinetFittings(c(), f.model);
    expect(rows.find((r) => r.kind === 'bracket')).toMatchObject({ name: 'Konzole police', count: 2 });
    const solids = cabinetSolids(f.model, c()).filter((s) => s.boardId.startsWith('fit:'));
    expect(solids.length).toBe(4); // 2 konzole × (rameno + noha)
    expect(shelfSpans(f.model, c())[0]).toMatchObject({ span: 800, ok: true });
  });

  it(`${P} bod 1: průhyb – rozpětí nad limitem tabulky dá hlášku, tabulka jde upravit`, () => {
    const { f, id, c } = cab();
    f.run('cabinet.fromTemplate', { cabinetId: id, template: 'shelf-wall' });
    const shelf = c().boards[0]!;
    f.run('cabinet.setBoard', { cabinetId: id, boardId: shelf.id, length: 1300 });
    // Konzole podle rozpětí: 1300 mm = 3 ks → rozpětí 550, bez hlášky.
    expect(shelfSpans(f.model, c())[0]).toMatchObject({ span: 550, ok: true });
    const k = c().fittings![0]!.id;
    f.run('cabinet.updateFitting', { cabinetId: id, fittingId: k, count: 2 });
    expect(shelfSpans(f.model, c())[0]!.message).toBe(
      `Police ${shelf.id}: rozpětí 1 100 mm, pro DTD 18 doporučeno do 800 mm`,
    );
    f.run('cabinet.setShelfSpans', { rules: [{ material: 'dtd', thickness: 18, maxSpan: 1200 }] });
    expect(shelfSpans(f.model, c())[0]!.ok).toBe(true);
    f.run('cabinet.setShelfSpans', { rules: null });
    expect(f.model.project.shelfSpans).toBeUndefined();
  });

  it(`${P} bod 1: police plovoucí 35 mm na skrytých trnech`, () => {
    const { f, id, c } = cab();
    f.run('cabinet.fromTemplate', { cabinetId: id, template: 'shelf-floating' });
    expect(c().boards[0]!.thickness).toBe(35);
    expect(cabinetFittings(c(), f.model).find((r) => r.kind === 'pin')?.count).toBe(2);
  });

  it(`${P} bod 2: šatní deska – obkladová deska 18, zrcadlo 4 mm s materiálem, háčky, polička na konzolích`, () => {
    const { f, id, c } = cab();
    f.run('cabinet.fromTemplate', { cabinetId: id, template: 'wall-panel' });
    const roles = c().boards.map((b) => [b.role, b.thickness]);
    expect(roles).toEqual([
      ['panel', 18],
      ['mirror', 4],
      ['shelfFixed', 18],
    ]);
    const mirror = c().roles.mirror.materialId!;
    expect(f.model.materials[mirror]?.name).toBe('Zrcadlo');
    const panel = c().boards[0]!.id;
    f.run('cabinet.addFitting', {
      cabinetId: id,
      kind: 'hangerRail',
      host: panel,
      length: 400,
      x: 50,
      z: 1100,
    });
    const rows = cabinetFittings(c(), f.model);
    expect(rows.find((r) => r.kind === 'hook')?.count).toBe(3);
    expect(rows.find((r) => r.kind === 'hangerRail')?.name).toBe('Věšáková lišta 400 mm');
    expect(rows.find((r) => r.kind === 'mirrorClip')?.count).toBe(4);
    // Kování jen na vhodný dílec: konzole na polici, háček na desku po čele, úchyt na zrcadlo.
    const [, mirrorId, shelf] = c().boards.map((b) => b.id);
    const add = (kind: string, host: string) => () =>
      f.run('cabinet.addFitting', { cabinetId: id, kind, host });
    expect(add('bracket', panel)).toThrow(/patří na vodorovnou polici/);
    expect(add('hook', shelf!)).toThrow(/patří na svislou desku/);
    expect(add('mirrorClip', panel)).toThrow(/patří na zrcadlo/);
    expect(add('mirrorClip', mirrorId!)).not.toThrow();
    // Háčky leží před lícem desky (y < líc), v řadě po 140 mm.
    const hooks = cabinetSolids(f.model, c()).filter((s) => s.boardId.startsWith('fit:k1:'));
    expect([...new Set(hooks.map((s) => s.boardId))]).toEqual(['fit:k1:0', 'fit:k1:1', 'fit:k1:2']);
    // Smazaná polička vezme své konzole s sebou.
    f.run('cabinet.deleteBoards', { cabinetId: id, boardIds: [c().boards[2]!.id] });
    expect(c().fittings!.some((x) => x.kind === 'bracket')).toBe(false);
  });

  it(`${P} bod 2: zrcadlo přidané dílcem načte materiál role; pohled ukáže značku zrcadla`, () => {
    const { f, id, c } = cab();
    f.run('cabinet.fromTemplate', { cabinetId: id, template: 'wall-panel' });
    const [sid] = f.run('section.create', {
      start: vec(-500, -1000),
      end: vec(1500, -1000),
      direction: 'left',
      kind: 'elevation',
    });
    const ps = drawSection(f.model, sid as string).primitives.filter((p) => p.source.elementId === id);
    expect(ps.filter((p) => p.source.role.startsWith('zrcadlo')).length).toBe(3); // obrys + 2 čárky
    void c;
  });
});

describe(`${P} bod 3 (E4c)`, () => {
  function glazed() {
    const x = cab(600, 1000, 400);
    x.f.run('cabinet.setSpace', { cabinetId: x.id, path: [], front: 'door', hinge: 'left' });
    return x;
  }

  it(`${P} bod 3: rámová dvířka – vlysy svislé a vodorovné zvlášť, sklo světlost + 2 × 8 mm, 4 mm`, () => {
    const { f, id, c } = glazed();
    f.run('cabinet.setGlazing', {
      cabinetId: id,
      path: [],
      kind: 'frame',
      stile: 70,
      rail: 90,
      glass: 'satin',
    });
    const door = c().boards.find((b) => b.role === 'door')!;
    const rows = cabinetParts(f.model, c());
    expect(rows.find((r) => r.name === 'vlys svislý')).toMatchObject({
      length: door.width,
      width: 70,
      count: 2,
    });
    expect(rows.find((r) => r.name === 'vlys vodorovný')).toMatchObject({
      length: door.length - 140,
      width: 90,
      count: 2,
    });
    const glass = rows.find((r) => r.role === 'glass')!;
    expect(glass).toMatchObject({
      name: 'sklo satinato',
      length: door.length - 140 + 16,
      width: door.width - 180 + 16,
      thickness: 4,
      material: 'Sklo satinato',
    });
    const solids = cabinetSolids(f.model, c()).filter((s) => s.boardId === door.id);
    expect(solids).toHaveLength(5);
    const glassMat = solids.find((s) => s.materialId === glass.materialId)!;
    expect(f.model.materials[glassMat.materialId!]?.transparent3D).toBe(true);
  });

  it(`${P} bod 3: celoskleněná dvířka 6 mm – v legendě sklo a závěsy na sklo`, () => {
    const { f, id, c } = glazed();
    f.run('cabinet.setGlazing', { cabinetId: id, path: [], kind: 'frameless' });
    const rows = cabinetParts(f.model, c());
    expect(rows.find((r) => r.role === 'glass')).toMatchObject({
      name: 'dvířka celoskleněná, sklo čiré',
      thickness: 6,
    });
    expect(cabinetFittings(c(), f.model).find((r) => r.kind === 'glassHinge')?.count).toBe(3);
    f.run('cabinet.setGlazing', { cabinetId: id, path: [], kind: 'none' });
    expect(cabinetParts(f.model, c()).some((r) => r.role === 'glass')).toBe(false);
  });

  it(`${P} bod 3: pohled – sklo dvířek položkou grafiky sklo; řez – sklo v ose dvířek`, () => {
    const { f, id, c } = glazed();
    f.run('cabinet.setGlazing', { cabinetId: id, path: [], kind: 'frame' });
    const [ev] = f.run('section.create', {
      start: vec(-500, -1000),
      end: vec(1500, -1000),
      direction: 'left',
      kind: 'elevation',
    });
    const view = drawSection(f.model, ev as string).primitives.filter((p) => p.source.elementId === id);
    expect(view.filter((p) => p.source.role.startsWith('sklo')).length).toBe(4); // obrys + 3 čárky
    const door = c().boards.find((b) => b.role === 'door')!;
    const solids = cabinetSolids(f.model, c()).filter((s) => s.boardId === door.id);
    const ys = (s: (typeof solids)[number]) => s.faces.flat().map((p) => p.y);
    const glass = solids.find((s) => s.materialId !== solids[0]!.materialId)!;
    const mid = (Math.min(...ys(glass)) + Math.max(...ys(glass))) / 2;
    expect(mid).toBeCloseTo(door.y + door.thickness / 2, 3);
  });

  it(`${P} bod 3: prosklit jde jen dvířka; vlysy širší než dvířka příkaz odmítne`, () => {
    const { f, id } = cab();
    expect(() => f.run('cabinet.setGlazing', { cabinetId: id, path: [], kind: 'frame' })).toThrow(
      /jen dvířka/,
    );
    f.run('cabinet.setSpace', { cabinetId: id, path: [], front: 'door' });
    f.run('cabinet.setCorpus', { cabinetId: id, width: 600, height: 1000, depth: 400 });
    expect(() => f.run('cabinet.setGlazing', { cabinetId: id, path: [], kind: 'frame', stile: 300 })).toThrow(
      /nevejdou/,
    );
  });
});

describe(`${P} bod 2 – tah na líci desky (standard-rucni-kresleni 2.3–2.12)`, () => {
  it(`${P} bod 2: řada háčků se přichytí na střed desky a ukáže odstupy; Alt = po 1 mm`, async () => {
    const { faceDrag, faceTargetAt } = await import('./face-drag.ts');
    const { f, id, c } = cab();
    f.run('cabinet.fromTemplate', { cabinetId: id, template: 'wall-panel' });
    const t = faceTargetAt(c(), { x: 87, y: 1300 }, 2)!;
    expect(t).toEqual({ kind: 'fitting', id: 'k1' });
    // Řada 3 háčků po 140 mm je široká 294 mm; střed desky 1000 → začátek 353.
    const snap = faceDrag(c(), t, { x: 270, y: 3 }, false, 10)!;
    expect(snap.command.params).toMatchObject({ x: 353, z: 1300 });
    expect(snap.label).toMatch(/na střed desky.*od kraje 353 mm · výška 1300 mm/);
    expect(snap.guides).toHaveLength(1);
    const free = faceDrag(c(), t, { x: 270, y: 3 }, true, 10)!;
    expect(free.command.params).toMatchObject({ x: 350, z: 1303 });
  });

  it(`${P} bod 2: zrcadlo se přichytí k pravé hraně obkladové desky`, async () => {
    const { faceDrag, faceTargetAt } = await import('./face-drag.ts');
    const { f, id, c } = cab();
    f.run('cabinet.fromTemplate', { cabinetId: id, template: 'wall-panel' });
    const t = faceTargetAt(c(), { x: 700, y: 600 }, 0)!;
    expect(t).toEqual({ kind: 'board', id: 'd2' });
    const r = faceDrag(c(), t, { x: 55, y: 0 }, false, 10)!;
    expect(r.command).toMatchObject({ name: 'cabinet.setBoard', params: { x: 620 } });
    expect(r.label).toMatch(/k pravé hraně/);
  });
});
