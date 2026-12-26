// Etapa 5 menu nábytku (docs/maketa-menu-nabytku.md 2 a 5): výšky zásuvek v mm, vzhled čel pro čelo / skříň / sestavu,
// smazání vlastního stylu, ustoupení soklu, odstupy viditelných nožek a kóty po dílcích pro celý výkres skříně.
import { describe, expect, it } from 'vitest';
import { undersideOf } from '../board-job/underside.ts';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { drawingRect } from '../sheet/layout.ts';
import { drawingSheetOf } from './drawing-refs.ts';
import { cabinetRails } from './rails.ts';
import { cabinetSolids } from './solids.ts';
import { drawerFaceHeights, frontFieldAt, frontFields } from './front-fields.ts';
import { UNDER_INSET } from './under-inset.ts';
import { handleInfo } from './handle-type.ts';
import type { Cabinet } from './types.ts';

const M = 'maketa-menu-nabytku 2';
const must = <T>(v: T | undefined | null): T => v ?? expect.fail('Chybí očekávaná hodnota');

/** Skříň 1200 × 1000 × 600 se dvěma přihrádkami vedle sebe: vlevo zásuvky, vpravo dvířka. */
function cab() {
  const f = fixture();
  const id = must(
    f.run('cabinet.create', {
      ...{ storeyId: f.storeyId, point: vec(0, 0), width: 1200, height: 1000, depth: 600, plinth: 100 },
    })[0],
  );
  const run = (name: string, p: object = {}) => f.run(`cabinet.${name}`, { cabinetId: id, ...p });
  run('splitSpace', { path: [], dir: 'cols' });
  run('setSpace', { path: [0], front: 'drawers', drawers: 3 });
  run('setSpace', { path: [1], front: 'door' });
  const c = () => f.model.cabinets[id] as Cabinet;
  const faces = () => drawerFaceHeights(must(frontFieldAt(c(), [0])));
  return { f, id, run, c, faces };
}
const sum = (v: readonly number[]) => Math.round(v.reduce((a, b) => a + b, 0));

describe(`${M}: zásuvky různých výšek`, () => {
  it(`${M}: výška čela v mm platí přesně, zbytek vezme spodní zásuvka a součet se nezmění`, () => {
    const { run, faces } = cab();
    const all = sum(faces());
    run('setDrawerHeight', { path: [0], drawer: 3, height: 140 });
    run('setDrawerHeight', { path: [0], drawer: 2, height: 200 });
    expect(faces().slice(1)).toEqual([200, 140]);
    expect(sum(faces())).toBe(all);
  });

  it(`${M}: u spodní zásuvky si zbytek rozdělí ostatní; nízká zásuvka se odmítne`, () => {
    const { f, id, run, faces } = cab();
    const all = sum(faces());
    run('setDrawerHeight', { path: [0], drawer: 1, height: 400 });
    expect(faces()[0]).toBeCloseTo(400, 0);
    expect(faces()[1]).toBeCloseTo(faces()[2] as number, 0);
    expect(sum(faces())).toBe(all);
    const r = f.editor.execute('cabinet.setDrawerHeight', {
      cabinetId: id,
      path: [0],
      drawer: 1,
      height: 800,
    });
    expect(r.ok).toBe(false);
    expect(faces()[0]).toBeCloseTo(400, 0);
  });

  it(`${M}: platí i u čela nezávislého na přihrádkách`, () => {
    const { run, c } = cab();
    run('setFrontsIndependent', { on: true });
    const at = must(frontFields(c()).find((x) => x.cell.front === 'drawers'));
    run('setDrawerHeight', { path: at.path, fronts: true, drawer: 3, height: 120 });
    expect(drawerFaceHeights(must(frontFieldAt(c(), at.path, true)))[2]).toBeCloseTo(120, 0);
  });
});

describe(`${M}: vzhled čel a úchytky`, () => {
  const cells = (c: Cabinet) => frontFields(c).map((x) => x.cell);

  it(`${M}: styl celé skříni, jen jednomu čelu a zpět hladké`, () => {
    const { f, run, c } = cab();
    run('setFrontLook', { template: 'hladke' });
    const [a, b] = cells(c());
    expect(a?.styleId).toBeTruthy();
    expect(b?.styleId).toBe(a?.styleId);
    const before = f.editor.history.length;
    run('setFrontLook', { path: [1], styleId: null });
    expect(cells(c()).map((x) => !!x.styleId)).toEqual([true, false]);
    expect(f.editor.history.length).toBe(before + 1);
  });

  it(`${M}: čelo, kam se rám nevejde, zůstane a příkaz to ohlásí`, () => {
    const { f, id, run, c } = cab();
    run('setDrawerHeight', { path: [0], drawer: 3, height: 90 });
    const r = f.editor.execute('cabinet.setFrontLook', { cabinetId: id, template: 'ramove-dub' });
    expect(r.ok && r.notes?.join()).toMatch(/Beze změny zůstalo polí s čely: 1/);
    expect(cells(c()).map((x) => !!x.styleId)).toEqual([false, true]);
  });

  it(`${M}: úchytka s roztečí a polohou, usazení čel jedním příkazem`, () => {
    const { f, run, c } = cab();
    const handle = { template: 'handleBar', params: { length: 192 } };
    run('setFrontLook', { handle, orient: 'horizontal', place: 'top', edge: 50, overlay: 'inset' });
    for (const x of cells(c())) {
      expect(x.overlay).toBe('inset');
      expect(x.handle).toMatchObject({ orient: 'horizontal', place: 'top', edge: 50 });
      expect(handleInfo(f.model, must(x.handle))?.size).toBe(192);
    }
  });

  it(`${M}: celá sestava najednou, jeden krok Zpět`, () => {
    const { f, id, run } = cab();
    const two = must(
      f.run('cabinet.create', {
        ...{ storeyId: f.storeyId, point: vec(1200, 0), width: 600, height: 1000, depth: 600, doors: 1 },
      })[0],
    );
    const a = must(f.run('assembly.create', { memberIds: [id, two] })[0]);
    run('setFrontLook', { overlay: 'full' });
    f.run('cabinet.setFrontLook', { assemblyId: a, overlay: 'half' });
    const all = () => [id, two].flatMap((x) => cells(f.model.cabinets[x] as Cabinet).map((y) => y.overlay));
    expect(all()).toEqual(['half', 'half', 'half']);
    f.editor.undo();
    expect(all()).toEqual(['full', 'full', undefined]);
  });

  it(`${M}: smazání vlastního stylu dá čelům hladké`, () => {
    const { f, run, c } = cab();
    const own = must(f.run('frontStyle.create', { template: 'ramove-dub', name: 'Můj rám' })[0]);
    run('setFrontLook', { path: [1], styleId: own });
    expect(f.editor.execute('frontStyle.delete', { styleId: own }).ok).toBe(false);
    f.run('frontStyle.delete', { styleId: own, detach: true });
    expect(f.model.frontStyles[own]).toBeUndefined();
    expect(cells(c()).some((x) => x.styleId)).toBe(false);
  });
});

describe(`${M}: sokl a nohy`, () => {
  it(`${M}: ustoupení soklu za líc čel; výchozí sokl zůstane v líci korpusu`, () => {
    const { run, c } = cab();
    const y = () => must(c().boards.find((b) => b.role === 'plinth')).y;
    expect(y()).toBe(18);
    run('setPlinth', { setback: 60 });
    expect(y()).toBe(60);
    run('setCorpus', { width: 1300 });
    expect(y()).toBe(60);
    run('setPlinth', { setback: 0 });
    expect(y()).toBe(18);
    run('setCorpus', { plinthStyle: 'flush' });
    expect(c().corpus?.legs).toBeUndefined();
  });

  it(`${M}: viditelné nožky: počet a odstupy mírou, drží po změně výšky i ve 3D`, () => {
    const { f, run, c } = cab();
    run('setUnderside', { kind: 'foot' });
    expect(undersideOf(c())).toMatchObject({
      count: 4,
      front: UNDER_INSET,
      rear: UNDER_INSET,
      side: UNDER_INSET,
    });
    run('setUnderside', { kind: 'foot', count: 6, front: 80, side: 120 });
    run('setUnderside', { kind: 'foot', height: 150 });
    expect(undersideOf(c())).toMatchObject({ count: 6, height: 150, front: 80, rear: 40, side: 120 });
    const feet = cabinetSolids(f.model, c()).filter((s) => JSON.stringify(s).includes('foot'));
    expect(feet.length).toBeGreaterThan(0);
  });
});

it(`${M}: kóty po dílcích pro všechny pohledy výkresu skříně, výkres se založí sám`, () => {
  const { f, run, c } = cab();
  run('setViewChains', { chains: true });
  const d = must(c().drawing);
  const views = [d.frontId, d.sectionId].map((x) => must(f.model.sections[must(x)]));
  expect(views.map((s) => s.cabinetChains)).toEqual([true, true]);
  run('setViewChains', { chains: false });
  expect(must(f.model.sections[must(d.frontId)]).cabinetChains).toBeUndefined();
});

it(`${M}: výkres samotné skříně na list: kresby se nepřekryjí, podruhé se list nezdvojí`, () => {
  const { f, id, run, c } = cab();
  const sheetId = must(run('createDrawingSheet')[0]);
  const sheet = () => must(f.model.sheets[sheetId]);
  expect(drawingSheetOf(f.model, c())).toBe(sheetId);
  expect(
    sheet()
      .drawings.map((d) => d.source.kind)
      .sort(),
  ).toEqual(['schedule', 'section', 'section', 'view']);
  const r = sheet().drawings.map((d) => drawingRect(f.model, d));
  for (const [i, a] of r.entries())
    for (const b of r.slice(i + 1))
      expect(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h).toBe(false);
  run('createDrawingSheet');
  expect(Object.keys(f.model.sheets)).toHaveLength(1);
  expect(sheet().drawings).toHaveLength(4);
  // Jeden krok Zpět vrátí i pohledy.
  f.editor.undo();
  expect(f.model.cabinets[id]?.drawing).toBeUndefined();
});

it(`${M}: profil tyče ze šablony se založí jednou a řez tyče má jeho míry`, () => {
  const { f, run, c } = cab();
  run('setSpace', { path: [1], shelves: 0 });
  run('setRails', { path: [1], rails: [{ kind: 'fixed', template: 'rhs-30x15' }] });
  const rail = () => must(cabinetRails(c())[0]);
  expect([rail().box.dy, rail().box.dz]).toEqual([15, 30]);
  run('setRails', { path: [1], rails: [{ id: 't1', kind: 'fixed', template: 'tube-25' }] });
  expect([rail().box.dy, rail().box.dz]).toEqual([25, 25]);
  run('setRails', { path: [1], rails: [{ id: 't1', kind: 'fixed', template: 'rhs-30x15' }] });
  expect(Object.values(f.model.profiles).filter((p) => p.source?.itemId === 'rhs-30x15')).toHaveLength(1);
});
