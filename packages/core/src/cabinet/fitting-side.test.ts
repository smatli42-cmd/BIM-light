// Doplňky na bok, příčku a záda z obou stran (kontrola-menu 5, maketa-menu-nabytku 5): poloha, kresba, IFC, výpis,
// náraz, zrcadlení a posun počátku.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { cabinetClashes } from './clash.ts';
import { drawCabinets } from './draw-view.ts';
import { fittingBoxes, itemBox } from './fittings.ts';
import { cabinetFittings } from './handles.ts';
import { mirroredCabinet } from './mirror.ts';
import { cabinetSolids } from './solids.ts';
import { bounds } from '../testing/furniture-shapes.ts';
import type { Cabinet } from './types.ts';

const P = 'kontrola-menu 5 / doplňky na bok';

function cab() {
  const f = fixture();
  const at = { storeyId: f.storeyId, point: vec(0, 0) };
  const [id] = f.run('cabinet.create', { ...at, width: 800, height: 2000, depth: 600 });
  const cid = id as string;
  const c = () => f.model.cabinets[cid] as Cabinet;
  const gen = (g: string) => c().boards.find((b) => b.gen === g)!;
  const add = (kind: string, host: string, more = {}) => {
    f.run('cabinet.addFitting', { cabinetId: cid, kind, host, ...more });
    return c().fittings!.at(-1)!;
  };
  const box = (i = -1) => itemBox(fittingBoxes(c(), c().fittings!.at(i)!).flat());
  return { f, cid, c, gen, add, box };
}

describe(P, () => {
  it(`${P}: tři háčky zvenku na pravém boku – trčí doprava, řadí se podél hloubky`, () => {
    const t = cab();
    const f = t.add('hook', t.gen('side-r').id, { side: 'right', count: 3, z: 1500 });
    expect(f).toMatchObject({ side: 'right' });
    const items = fittingBoxes(t.c(), f);
    expect(items).toHaveLength(3);
    const k = t.box();
    expect(k.x).toBe(800);
    expect(k.dx).toBeGreaterThan(20);
    const side = t.gen('side-r');
    expect(k.y + k.dy / 2).toBeCloseTo(side.y + side.length / 2, 0);
    // Položky jdou od čela dozadu.
    expect(itemBox(items[0]!).y).toBeLessThan(itemBox(items[2]!).y);
  });

  it(`${P}: levý bok zvenku, příčka z obou stran a záda zezadu`, () => {
    const t = cab();
    t.add('hook', t.gen('side-l').id, { side: 'left', count: 2 });
    let k = t.box();
    expect(k.x + k.dx).toBe(0);
    t.add('hangerRail', t.gen('back').id, { side: 'back' });
    k = t.box();
    expect(k.y).toBe(t.gen('back').y + t.gen('back').thickness);
    t.f.run('cabinet.addBoard', {
      ...{ cabinetId: t.cid, role: 'carcass', name: 'příčka', orientation: 'side' },
      ...{ x: 400, y: 18, z: 18, length: 500, width: 1900 },
    });
    const p = t.c().boards.at(-1)!;
    t.add('hook', p.id, { side: 'left' });
    expect(t.box().x + t.box().dx).toBe(400);
    t.add('hook', p.id, { side: 'right' });
    expect(t.box().x).toBe(418);
  });

  it(`${P}: bez zadané strany bok dovnitř kusu, deska po čele jako dosud`, () => {
    const t = cab();
    t.add('hook', t.gen('side-r').id);
    expect(t.box().x + t.box().dx).toBe(782);
    const plain = t.add('hook', t.gen('back').id, { count: 3 });
    const front = t.add('hook', t.gen('back').id, { count: 3, side: 'front' });
    expect(fittingBoxes(t.c(), front)).toEqual(fittingBoxes(t.c(), plain));
  });

  it.each([
    ['side-l', 'left'],
    ['side-l', 'right'],
    ['side-r', 'right'],
    ['back', 'back'],
    ['back', 'front'],
  ])(`${P}: skutečný tvar háčku a lišty na dílci %s, strana %s, míří od desky a drží obal`, (gen, side) => {
    for (const kind of ['hook', 'hangerRail']) {
      const t = cab();
      const id = t.add(kind, t.gen(gen).id, { side, count: 1 }).id;
      const k = t.box();
      const own = cabinetSolids(t.f.model, t.c()).filter((x) => x.boardId === `fit:${id}:0`);
      const b = bounds(own);
      expect(b.x[0]).toBeCloseTo(k.x, 0);
      expect(b.x[1]).toBeCloseTo(k.x + k.dx, 0);
      expect(b.y[0]).toBeCloseTo(k.y, 0);
      expect(b.y[1]).toBeCloseTo(k.y + k.dy, 0);
      // Destička (pás) leží na ploše desky, ne na volném konci háčku.
      const plate = bounds(own.filter((x) => /\/(plate|strip)/.test(x.key)));
      const at = {
        left: [plate.x[1], k.x + k.dx],
        right: [plate.x[0], k.x],
        back: [plate.y[0], k.y],
        front: [plate.y[1], k.y + k.dy],
      }[side]!;
      expect(at[0]).toBeCloseTo(at[1]!, 0);
    }
  });

  it(`${P}: x je menší okraj řady podél hloubky, úzký bok řadu stáhne`, () => {
    const t = cab();
    t.add('hook', t.gen('side-l').id, { side: 'left', count: 3, x: 40 });
    expect(t.box().y).toBe(40);
    t.add('hook', t.gen('side-l').id, { side: 'left', count: 6 });
    const side = t.gen('side-l');
    expect(t.box().y).toBeGreaterThanOrEqual(side.y);
    expect(t.box().y + t.box().dy).toBeLessThanOrEqual(side.y + side.length);
  });

  it(`${P}: špatná strana a strana koleček se odmítne`, () => {
    const t = cab();
    expect(() => t.add('hook', t.gen('side-l').id, { side: 'front' })).toThrow(
      /jen na straně left nebo right/,
    );
    expect(() => t.add('caster', t.gen('bottom').id, { side: 'top' })).toThrow(/side/);
  });

  it(`${P}: přesun háčků na desku po čele vezme její stranu a zahodí polohu po hloubce`, () => {
    const t = cab();
    const f = t.add('hook', t.gen('side-l').id, { side: 'left', x: 40 });
    t.f.run('cabinet.updateFitting', { cabinetId: t.cid, fittingId: f.id, host: t.gen('back').id });
    expect(t.c().fittings![0]!.side).toBeUndefined();
    expect(t.c().fittings![0]!.x).toBeUndefined();
  });

  it(`${P}: 3D, výpis a půdorys; kování bez strany se v půdorysu dál nekreslí`, () => {
    const t = cab();
    const view = Object.values(t.f.model.views).find((v) => v.storeyId === t.f.storeyId)!;
    const inPlan = () =>
      drawCabinets(t.f.model, view).filter((p) => (p.source.role ?? '').startsWith('kování fit:'));
    t.add('hook', t.gen('back').id, { count: 3 });
    expect(inPlan()).toHaveLength(0);
    const f = t.add('hook', t.gen('side-r').id, { side: 'right', count: 3 });
    expect(inPlan()).toHaveLength(fittingBoxes(t.c(), f).flat().length);
    const xs = cabinetSolids(t.f.model, t.c())
      .filter((s) => s.boardId.startsWith(`fit:${f.id}:`))
      .flatMap((s) => s.faces.flat().map((p) => p.x));
    expect(Math.max(...xs)).toBeGreaterThan(820);
    expect(
      cabinetFittings(t.c(), t.f.model)
        .filter((r) => r.kind === 'hook')
        .reduce((n, r) => n + r.count, 0),
    ).toBe(6);
  });

  it(`${P}: háčky na boku u stěny a proti polici hlásí náraz, volné ne`, () => {
    const t = cab();
    t.add('hook', t.gen('side-r').id, { side: 'right', count: 2 });
    expect(cabinetClashes(t.f.model)).toEqual([]);
    const at = { storeyId: t.f.storeyId, point: vec(805, 0) };
    t.f.run('cabinet.create', { ...at, width: 600, height: 2000, depth: 600 });
    const hits = cabinetClashes(t.f.model).filter((x) => x.kind === 'partClash');
    expect(hits).toHaveLength(1);
    expect(hits[0]!.message).toMatch(/háč.*naráží do kusu/i);
  });

  it(`${P}: zrcadlení prohodí stranu, poloha po hloubce zůstane`, () => {
    const t = cab();
    t.add('hook', t.gen('side-r').id, { side: 'right', count: 2, x: 60 });
    const was = t.box();
    const m = mirroredCabinet(t.c());
    const now = itemBox(fittingBoxes(m, m.fittings![0]!).flat());
    expect(m.fittings![0]!.side).toBe('left');
    expect(now.y).toBe(was.y);
    expect(now.x + now.dx).toBeCloseTo(800 - was.x, 5);
  });

  it(`${P}: zrcadlo a polička na bok jedním příkazem, konzole drží za hranu u boku`, () => {
    const t = cab();
    const host = t.gen('side-r').id;
    t.f.run('cabinet.addAccessory', { cabinetId: t.cid, kind: 'mirror', host, side: 'right' });
    expect(t.c().boards.at(-1)).toMatchObject({ role: 'mirror', orientation: 'side', x: 800, thickness: 4 });
    expect(t.box().x).toBeGreaterThanOrEqual(800);
    t.f.run('cabinet.addAccessory', { cabinetId: t.cid, kind: 'shelf', host, side: 'right', depth: 200 });
    expect(t.c().boards.at(-1)).toMatchObject({ role: 'shelfFixed', x: 800, length: 200 });
    expect(t.c().fittings!.at(-1)).toMatchObject({ kind: 'bracket', side: 'left' });
    expect(t.box().x).toBe(800);
  });

  it(`${P} / kontrola editorů: míra, která by háčky nebo lištu poslala mimo desku, se odmítne`, () => {
    const t = cab();
    const back = t.add('hook', t.gen('back').id, { count: 3 });
    const side = t.add('hook', t.gen('side-r').id, { side: 'right', count: 3 });
    const rail = t.add('hangerRail', t.gen('back').id);
    const set = (fittingId: string, more: object) =>
      t.f.editor.execute('cabinet.updateFitting', { cabinetId: t.cid, fittingId, ...more });
    for (const [id, more] of [
      [back.id, { x: -50 }],
      [back.id, { x: 99999 }],
      [back.id, { z: 99999 }],
      [back.id, { z: -5 }],
      [back.id, { count: 50 }],
      [side.id, { x: 900 }],
      [rail.id, { x: 700 }],
    ] as const) {
      const r = set(id, more);
      expect(r.ok ? '' : r.error.message, JSON.stringify(more)).toMatch(/by vyšel mimo dílec/);
    }
    expect(set(back.id, { x: 100, z: 1500 }).ok).toBe(true);
    expect(set(back.id, { x: null }).ok).toBe(true);
  });
});
