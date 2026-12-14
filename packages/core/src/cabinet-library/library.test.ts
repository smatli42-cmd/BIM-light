// Vlastní knihovna skříní mimo projekt (docs/STAV-nabytek-knihovna.md, akceptační list SK 1–7).
import { describe, expect, it } from 'vitest';
import { errors, project, type Project } from '../clipboard/testing.ts';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { MemoryPlatform } from '../persistence/memory-platform.ts';
import { entryObject, parseCabinetEntry } from './file.ts';
import { CabinetLibraryStore } from './store.ts';
import type { ClipPackage } from '../clipboard/types.ts';

const N = 'STAV-nabytek-knihovna SK';

/** Spodní skříňka 600 × 870 × 600: nahoře přihrádka 590 s troubou, dole zásuvka; vedle druhá pod desku. */
function kitchen(p: Project) {
  const [c] = p.run('cabinet.create', {
    storeyId: p.storeyId,
    point: vec(0, 0),
    width: 600,
    height: 870,
    depth: 600,
    plinth: 100,
  });
  const [c2] = p.run('cabinet.create', {
    storeyId: p.storeyId,
    point: vec(600, 0),
    width: 600,
    height: 870,
    depth: 600,
  });
  p.run('cabinet.splitSpace', { cabinetId: c, path: [], dir: 'rows' });
  p.run('cabinet.setSpaceSize', { cabinetId: c, path: [0], size: 590 });
  p.run('cabinet.setSpace', { cabinetId: c, path: [1], front: 'drawers', drawers: 1 });
  const [oven] = p.run('item.place', { template: 'oven', host: { cabinetId: c, path: [0] } });
  const [top] = p.run('worktop.create', { cabinetIds: [c, c2] });
  return { c: c as Id, oven: oven as Id, top: top as Id };
}

const asJson = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

/** Položka knihovny ze skříně (jako aplikace: dotaz cabinetLibrary.pack + úložiště). */
async function saved(p: Project, c: Id, name = 'Spodní 60 trouba', set = 'Kuchyň – spodní') {
  const store = new CabinetLibraryStore(new MemoryPlatform(), 'skrine', () => 'SKR1');
  const pkg = asJson(p.query<ClipPackage>('cabinetLibrary.pack', { cabinetId: c }));
  const e = await store.save(pkg, { name, set });
  return { store, e, file: asJson(entryObject(e)) };
}

describe(`${N}: vlastní knihovna skříní`, () => {
  it(`${N} 1: položka nese celou skříň a troubu s typem, bez pracovní desky`, async () => {
    const p = project(1);
    const { c } = kitchen(p);
    const { e } = await saved(p, c);
    const m = e.package.model;
    expect(Object.keys(m.cabinets)).toEqual([c]);
    const oven = Object.values(m.items)[0];
    expect(oven?.host).toMatchObject({ cabinetId: c, space: expect.any(String) });
    expect(m.itemTypes[oven?.typeId as Id]?.appliance).toBeDefined();
    expect(Object.keys(m.worktops)).toEqual([]);
    expect(e).toMatchObject({ id: 'SKR1', name: 'Spodní 60 trouba', set: 'Kuchyň – spodní', version: 1 });
  });

  it(`${N} 2: knihovna je mimo projekt – soubor skrine/<id>.bimskr, poškozený se jen ukáže`, async () => {
    const p = project(1);
    const { c } = kitchen(p);
    const platform = new MemoryPlatform();
    const store = new CabinetLibraryStore(platform, 'skrine', () => 'A1');
    await store.save(asJson(p.query<ClipPackage>('cabinetLibrary.pack', { cabinetId: c })), { name: 'X' });
    expect(platform.files.has('skrine/A1.bimskr')).toBe(true);
    await platform.writeTextAtomic('skrine/vadny.bimskr', '{nic');
    const list = await store.list();
    expect(list.map((x) => ('name' in x ? x.name : x.broken))).toEqual([
      'X',
      'Soubor není čitelná skříň z knihovny',
    ]);
    expect(platform.files.has('skrine/vadny.bimskr')).toBe(true);
  });

  it(`${N} 3: vložení do nového projektu – skříň v bodě, trouba v přihrádce, materiál „Název (2)“`, async () => {
    const p = project(1);
    const { c } = kitchen(p);
    const { file } = await saved(p, c);
    const t = project(2);
    const carcass = p.model.materials[p.model.cabinets[c]?.roles.carcass.materialId as Id];
    t.run('material.create', {
      name: carcass?.name,
      category: carcass?.category,
      color: '#123456',
      hatchId: carcass?.hatchId,
    });
    const [nc] = t.run('cabinetLibrary.place', { entry: file, storeyId: t.storeyId, point: vec(2000, 500) });
    const cab = t.model.cabinets[nc as Id];
    expect(cab?.position).toEqual(vec(2000, 500));
    expect(cab?.library).toEqual({
      libraryId: 'moje-skrine',
      itemId: 'SKR1',
      version: 1,
      name: 'Spodní 60 trouba',
    });
    const oven = Object.values(t.model.items)[0];
    expect(oven?.host?.cabinetId).toBe(nc);
    expect(t.model.materials[cab?.roles.carcass.materialId as Id]?.name).toBe(`${carcass?.name} (2)`);
    expect(Object.keys(t.model.worktops)).toEqual([]);
    expect(errors(t.model)).toEqual([]);
  });

  it(`${N} 3: vložení zády ke stěně – natočení podle stěny jako cabinetType.place`, async () => {
    const p = project(1);
    const { c } = kitchen(p);
    const { file } = await saved(p, c);
    const t = project(2);
    const [w] = t.run('wall.create', {
      storeyId: t.storeyId,
      typeId: t.byName('wallTypes', 'Zdivo 300'),
      path: { kind: 'line', start: vec(0, 0), end: vec(4000, 0) },
    });
    const [nc] = t.run('cabinetLibrary.place', { entry: file, wallId: w, point: vec(2000, 500) });
    const viaType = t.model.cabinets[nc as Id];
    expect(Math.abs((viaType?.angle ?? 0) % 180)).toBeCloseTo(0, 6);
    expect(viaType?.storeyId).toBe(t.storeyId);
  });

  it(`${N} 4–5: aktualizace z nové verze nahradí tělo, umístění a označení zůstanou`, async () => {
    const p = project(1);
    const { c } = kitchen(p);
    const { store, file } = await saved(p, c);
    const t = project(2);
    const [nc] = t.run('cabinetLibrary.place', { entry: file, storeyId: t.storeyId, point: vec(100, 100) });
    t.run('cabinet.update', { cabinetId: nc, angle: 90, mark: 'K7', status: 'existing' });
    const before = t.model.cabinets[nc as Id];
    // Nová verze v knihovně: skříň 800 široká.
    p.run('cabinet.setCorpus', { cabinetId: c, width: 800 });
    const pkg2 = asJson(p.query<ClipPackage>('cabinetLibrary.pack', { cabinetId: c }));
    const e2 = await store.save(pkg2, {
      name: 'Spodní 60 trouba',
      set: 'Kuchyň – spodní',
      replaceId: 'SKR1',
    });
    expect(e2.version).toBe(2);
    expect(t.model.cabinets[nc as Id]?.corpus?.width).toBe(600);
    t.run('cabinetLibrary.update', { cabinetId: nc, entry: asJson(entryObject(e2)) });
    const after = t.model.cabinets[nc as Id];
    expect(after?.corpus?.width).toBe(800);
    expect(after).toMatchObject({
      position: before?.position,
      angle: 90,
      mark: 'K7',
      elevation: before?.elevation,
    });
    expect(after?.library?.version).toBe(2);
    const items = Object.values(t.model.items);
    expect(items).toHaveLength(1);
    expect(items[0]?.host?.cabinetId).toBe(nc);
    // Kontrola rozdílu: spotřebiče mají stav a variantu skříně, ne zdrojového projektu.
    expect(items[0]?.status).toBe('existing');
    expect(items[0]?.variant).toEqual(after?.variant);
    expect(errors(t.model)).toEqual([]);
    t.editor.undo();
    expect(t.model.cabinets[nc as Id]?.corpus?.width).toBe(600);
  });

  it(`${N} 5: uložení skříně jí zapíše odkaz (cabinetLibrary.save)`, async () => {
    const p = project(1);
    const { c } = kitchen(p);
    const { e } = await saved(p, c);
    p.run('cabinetLibrary.save', { cabinetId: c, itemId: e.id, name: e.name, version: e.version });
    expect(p.model.cabinets[c]?.library).toMatchObject({ itemId: 'SKR1', version: 1 });
    // Další balíček odkaz nenese (je to obsah položky, ne instance).
    const pkg = p.query<ClipPackage>('cabinetLibrary.pack', { cabinetId: c });
    expect(pkg.model.cabinets[c]?.library).toBeUndefined();
  });

  it(`${N} 6: přejmenovat, přesunout do sady, export sady a import – novější verze se nepřepíše`, async () => {
    const p = project(1);
    const { c } = kitchen(p);
    const { store } = await saved(p, c);
    await store.rename('SKR1', 'Trouba 60', 'Kuchyň – vysoké');
    const text = await store.exportText('Kuchyň – vysoké');
    expect(await store.exportText('Jiná')).toContain('"entries":[]');
    const other = new CabinetLibraryStore(new MemoryPlatform());
    expect(await other.importText(text)).toMatchObject({ added: ['Trouba 60'], skipped: [] });
    await store.save(asJson(p.query<ClipPackage>('cabinetLibrary.pack', { cabinetId: c })), {
      name: 'Trouba 60',
      replaceId: 'SKR1',
    });
    const older = await store.importText(text);
    expect(older.skipped).toHaveLength(1);
    await store.remove('SKR1');
    expect(await store.list()).toEqual([]);
  });

  it(`${N} 7: dotaz cabinetLibrary.list – sady, rozměry, spotřebiče; poškozená položka s důvodem`, async () => {
    const p = project(1);
    const { c } = kitchen(p);
    const { file } = await saved(p, c);
    const r = p.query<{ sets: { set: string; entries: unknown[] }[]; broken: string[] }>(
      'cabinetLibrary.list',
      { library: [file, { format: 'bim-light-skrin', id: 'x' }] },
    );
    expect(r.sets).toEqual([
      {
        set: 'Kuchyň – spodní',
        entries: [
          expect.objectContaining({
            name: 'Spodní 60 trouba',
            size: { width: 600, height: 870, depth: 600 },
            appliances: ['Trouba vestavná'],
          }),
        ],
      },
    ]);
    expect(r.broken).toHaveLength(1);
  });

  it(`${N} 2: položka projde migrací a nečitelný balíček je chyba s názvem skříně`, () => {
    const bad = parseCabinetEntry({
      format: 'bim-light-skrin',
      id: 'a',
      name: 'Rozbitá',
      version: 1,
      package: { format: 'nic' },
    });
    expect(bad).toMatchObject({ ok: false, error: expect.stringContaining('Rozbitá') });
  });
});
