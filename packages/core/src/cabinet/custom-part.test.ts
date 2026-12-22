// Vlastní díly nábytku (docs/STAV-tvary-3d.md, D 1–5): podnož stolu a podpěra police z 3D předmětu – určení
// šablony, převzaté míry, usazení pod desku a na záda, počet, materiál a výpis.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { BENT_BRACKET, TRAPEZOID_FRAME, X_FRAME } from '../item-template/example-parts.ts';
import { templateFor } from '../item/template-for.ts';
import { fixture } from '../testing/fixture.ts';
import { cabinetCustomParts } from './custom-parts.ts';
import { cabinetFittings } from './handles.ts';
import { cabinetSolids } from './solids.ts';
import { TABLE_TOP } from './table.ts';
import type { Cabinet } from './types.ts';

const P = 'STAV-tvary-3d / D';
type F = ReturnType<typeof fixture>;

const err = (f: F, name: string, p: unknown) => {
  const r = f.editor.execute(name, p);
  return r.ok ? '' : r.error.message;
};
const template = (f: F, definition: object) => f.run('itemTemplate.create', { definition })[0] as string;

function table(p: object = {}) {
  const f = fixture();
  const [id] = f.run('cabinet.createTable', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    width: 1800,
    depth: 800,
    height: 750,
    ...p,
  });
  const c = () => f.model.cabinets[id as string] as Cabinet;
  const boxes = () => cabinetCustomParts(f.model, c()).map((x) => x.box);
  return {
    f,
    id: id as string,
    c,
    boxes,
    set: (q: object) => f.run('cabinet.setTable', { cabinetId: id, ...q }),
  };
}

/** Skříň s jednou policí a konzolemi vlastního tvaru. */
function shelf(width = 900) {
  const f = fixture();
  const at = { storeyId: f.storeyId, point: vec(0, 0) };
  const [id] = f.run('cabinet.create', { ...at, width, height: 800, depth: 300 });
  f.run('cabinet.setSpace', { cabinetId: id, path: [], front: 'none', shelves: 1 });
  const c = () => f.model.cabinets[id as string] as Cabinet;
  const board = c().boards.find((b) => b.role === 'shelfAdjustable' || b.role === 'shelfFixed');
  return { f, id: id as string, c, host: board?.id as string };
}

const zMax = (f: F, c: Cabinet, id: string) =>
  Math.max(
    ...cabinetSolids(f.model, c)
      .filter((s) => s.boardId === id)
      .flatMap((s) => s.faces.flat().map((p) => p.z)),
  );

describe(`${P} 1: k čemu předmět slouží`, () => {
  it(`${P} 1: podnož, podpěra i úchytka jsou jedno pole uložení; díl má jen jedno a funkci kování`, () => {
    const f = fixture();
    const id = template(f, X_FRAME);
    expect(templateFor(f.model, { custom: id }).part?.mount).toBe('tableBase');
    expect(
      err(f, 'itemTemplate.create', { definition: { ...X_FRAME, mounts: ['tableBase', 'free'] } }),
    ).toMatch(/jen uložení „tableBase“/);
    expect(
      err(f, 'itemTemplate.create', { definition: { ...BENT_BRACKET, takes: { width: 'pás' } } }),
    ).toMatch(/tohle nepřebírá/);
  });

  it(`${P} 1: změna uložení v editoru sama nastaví funkci a zpět na nábytek zahodí převzaté míry`, () => {
    const f = fixture();
    const { takes: _t, ...plain } = X_FRAME;
    const id = template(f, { ...plain, mounts: ['free'], function: 'furniture' });
    f.run('itemTemplate.setInfo', { id, mounts: ['tableBase'] });
    expect(f.model.itemTemplates[id]).toMatchObject({ function: 'hardware' });
    // Bez zapsaných měr se převezmou ty pojmenované hloubka a výška.
    expect(templateFor(f.model, { custom: id }).part?.takes).toEqual({ depth: 'hloubka', height: 'výška' });
    f.run('itemTemplate.setInfo', { id, takes: { depth: 'hloubka' } });
    f.run('itemTemplate.setInfo', { id, mounts: ['free'] });
    expect(f.model.itemTemplates[id]).toMatchObject({ function: 'furniture' });
    expect(f.model.itemTemplates[id]?.takes).toBeUndefined();
  });

  it(`${P} 1: díl se nevkládá samostatně – hláška řekne, kam patří`, () => {
    const f = fixture();
    const at = { storeyId: f.storeyId, point: vec(0, 0) };
    expect(err(f, 'item.place', { ...at, template: template(f, X_FRAME) })).toMatch(/cabinet.setTable/);
    expect(err(f, 'item.place', { ...at, template: template(f, BENT_BRACKET) })).toMatch(/addFitting/);
  });
});

describe(`${P} 2–4: podnož stolu`, () => {
  it(`${P} 2: převezme šířku, hloubku a výšku pod desku a při změně stolu se přizpůsobí`, () => {
    const { boxes, set } = table({ basePart: { template: 'trapezoid-frame' } });
    expect(boxes()).toEqual([{ x: 50, y: 50, z: 0, dx: 1700, dy: 700, dz: 725 }]);
    set({ width: 2200, depth: 900, height: 900, inset: 100 });
    expect(boxes()).toEqual([{ x: 100, y: 100, z: 0, dx: 2000, dy: 700, dz: 875 }]);
  });

  it(`${P} 2: vršek podnože dosedá na spodek desky a nohy z profilu zmizí; zpět na rám je vrátí`, () => {
    const { f, c, set } = table({ basePart: { template: 'trapezoid-frame' } });
    const top = c().boards.find((b) => b.gen === TABLE_TOP);
    expect(zMax(f, c(), 'base:1')).toBeCloseTo(top?.z ?? 0, 3);
    expect(c().profileParts ?? []).toEqual([]);
    set({ base: 'frame' });
    expect(c().profileParts?.length).toBeGreaterThan(0);
    expect(c().table?.baseTypeId).toBeUndefined();
  });

  it(`${P} 3: dvě podnože na koncích – vnější hrany na odsazení, druhá zrcadlená; na krátký stůl jedna`, () => {
    const { f, id, c, boxes, set } = table({ basePart: { template: 'x-frame' } });
    expect(c().table?.baseCount).toBe(2);
    expect(boxes().map((b) => [b.x, b.dx, b.dy])).toEqual([
      [50, 80, 700],
      [1670, 80, 700],
    ]);
    set({ shape: 'round' });
    expect(boxes()).toHaveLength(1);
    f.run('cabinet.setTable', { cabinetId: id, shape: 'rect', depth: 800, baseCount: 2 });
    set({ baseCount: 1 });
    expect(boxes().map((b) => b.x)).toEqual([860]);
    expect(err(f, 'cabinet.setTable', { cabinetId: id, width: 300, inset: 100, baseCount: 2 })).toMatch(
      /nevejdou/,
    );
  });

  it(`${P} 2: kulatý stůl má jednu podnož vepsanou do kruhu`, () => {
    const { f, id, boxes, set } = table({ shape: 'round', width: 1200, basePart: { template: 'x-frame' } });
    expect(boxes()).toHaveLength(1);
    const b = boxes()[0]!;
    expect(b.x + b.dx / 2).toBe(600);
    expect(Math.hypot(b.dx, b.dy) / 2).toBeLessThanOrEqual(600);
    expect(err(f, 'cabinet.setTable', { cabinetId: id, baseCount: 2 })).toMatch(/Kulatý stůl/);
    set({ shape: 'rect', depth: 800 });
    expect(boxes()).toHaveLength(1);
  });

  it(`${P} 4: pevná výška podnože srovná výšku stolu a příkaz to oznámí`, () => {
    const { f, id, c } = table();
    const tpl = template(f, { ...X_FRAME, takes: { depth: 'hloubka' } });
    f.run('cabinet.setTable', { cabinetId: id, basePart: { template: tpl } });
    const r = f.editor.execute('itemType.update', { typeId: c().table?.baseTypeId, params: { výška: 1000 } });
    expect(r.ok && r.notes?.join()).toMatch(/pevnou výšku – stůl je vysoký 1025 mm \(bylo 750\)/);
    expect(c().table?.height).toBe(1025);
    expect(zMax(f, c(), 'base:1')).toBeCloseTo(c().boards.find((b) => b.gen === TABLE_TOP)?.z ?? 0, 3);
  });

  it(`${P} 4: podnož s pevnými rozměry větší než deska je chyba, model se nezmění`, () => {
    const { f, id, c } = table({ width: 900 });
    const tpl = template(f, { ...TRAPEZOID_FRAME, takes: { height: 'výška' } });
    const before = c();
    expect(err(f, 'cabinet.setTable', { cabinetId: id, basePart: { template: tpl } })).toMatch(
      /větší než deska/,
    );
    expect(c()).toBe(before);
  });
});

describe(`${P} 5: podpěra police`, () => {
  it(`${P} 5: horní líc pod policí, záda na zadech, hloubka podle police, počet podle délky`, () => {
    const { f, id, c, host } = shelf(1400);
    f.run('cabinet.addFitting', { cabinetId: id, kind: 'bracket', host, part: { template: 'bent-bracket' } });
    const parts = cabinetCustomParts(f.model, c());
    const plain = shelf(1400);
    plain.f.run('cabinet.addFitting', { cabinetId: plain.id, kind: 'bracket', host: plain.host });
    const same = cabinetFittings(plain.c(), plain.f.model).find((r) => r.kind === 'bracket');
    expect(parts).toHaveLength(same?.count ?? -1);
    const b = c().boards.find((x) => x.id === host)!;
    const back = c().boards.find((x) => x.role === 'back');
    for (const { box } of parts) {
      expect(box.z + box.dz).toBeCloseTo(b.z, 6);
      expect(box.y).toBeCloseTo(b.y + 20, 6);
      if (back) expect(box.y + box.dy).toBeCloseTo(back.y, 6);
    }
  });

  it(`${P} 5: počet jde změnit a part null vrátí konzoli L`, () => {
    const { f, id, c, host } = shelf();
    f.run('cabinet.addFitting', { cabinetId: id, kind: 'bracket', host, part: { template: 'bent-bracket' } });
    const fittingId = c().fittings?.[0]?.id;
    f.run('cabinet.updateFitting', { cabinetId: id, fittingId, count: 3 });
    expect(cabinetCustomParts(f.model, c())).toHaveLength(3);
    f.run('cabinet.updateFitting', { cabinetId: id, fittingId, part: null });
    expect(cabinetCustomParts(f.model, c())).toEqual([]);
    expect(cabinetSolids(f.model, c()).some((s) => s.boardId.startsWith('fit:'))).toBe(true);
    expect(
      err(f, 'cabinet.addFitting', { cabinetId: id, kind: 'pin', host, part: { template: 'bent-bracket' } }),
    ).toMatch(/jen konzole/);
  });

  it(`${P} 6: výpis kování – název, počet a materiál obou dílů`, () => {
    const { f, id, c, host } = shelf();
    f.run('cabinet.addFitting', {
      cabinetId: id,
      kind: 'bracket',
      host,
      count: 2,
      part: { template: 'bent-bracket' },
    });
    const row = cabinetFittings(c(), f.model).find((r) => r.name === 'Ohýbaná konzole');
    expect(row).toMatchObject({ count: 2, kind: 'bracket' });
    expect(row?.material).toBeTruthy();
    const t = table({ basePart: { template: 'x-frame' } });
    expect(cabinetFittings(t.c(), t.f.model)).toMatchObject([{ name: 'Rám X', count: 2, kind: 'base' }]);
  });
});
