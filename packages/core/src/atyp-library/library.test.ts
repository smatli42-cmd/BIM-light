// Knihovna Moje atypy (navrh-atyp-nabytek-2 3.13, A5b akceptační list 1–7): uložit atyp a sestavu, vložit
// do jiného projektu vcelku, Aktualizovat z knihovny, export a import souboru.
import { describe, expect, it } from 'vitest';
import { errors, project, type Project } from '../clipboard/testing.ts';
import type { Id } from '../ids/index.ts';
import { MemoryPlatform } from '../persistence/memory-platform.ts';
import { entryObject, parseAtypEntry } from './file.ts';
import { AtypLibraryStore } from './store.ts';
import type { AtypEntry, AtypKind } from './types.ts';

const N = 'navrh-atyp-nabytek-2 3.13 / A5b';

/** Kuchyň: tři spodní skříňky 600, v první trouba, přes všechny deska, sestava se soklem. */
function kitchen(p: Project) {
  const box = (x: number) =>
    p.run('cabinet.create', {
      storeyId: p.storeyId,
      point: { x, y: 0 },
      width: 600,
      height: 870,
      depth: 600,
      plinth: 100,
    })[0] as Id;
  const ids = [box(0), box(600), box(1200)];
  const k1 = ids[0]!;
  p.run('cabinet.splitSpace', { cabinetId: k1, path: [], dir: 'rows' });
  p.run('cabinet.setSpaceSize', { cabinetId: k1, path: [0], size: 590 });
  const [oven] = p.run('item.place', { template: 'oven', mount: { kind: 'slot', cabinetId: k1, path: [0] } });
  const [top] = p.run('worktop.create', { cabinetIds: ids });
  const [aid] = p.run('assembly.create', { memberIds: ids, name: 'Kuchyň' });
  const [plinth] = p.run('assembly.addSharedPart', { assemblyId: aid, kind: 'plinth' });
  return { ids, k1, oven: oven!, top: top!, aid: aid!, plinth: plinth! };
}

const asJson = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

/** Položka do knihovny jako aplikace: dotaz atypLibrary.pack → úložiště → příkaz atypLibrary.save. */
async function save(p: Project, store: AtypLibraryStore, id: Id, name: string, replaceId?: string) {
  const r = asJson(p.query<{ kind: AtypKind; package: AtypEntry['package'] }>('atypLibrary.pack', { id }));
  const e = await store.save(r.package, { name, kind: r.kind, ...(replaceId && { replaceId }) });
  p.run('atypLibrary.save', { id, itemId: e.id, name: e.name, version: e.version });
  return asJson(entryObject(e));
}

const lib = () => new AtypLibraryStore(new MemoryPlatform(() => new Date('2026-12-19T10:00:00Z')));

describe(N, () => {
  it(`${N} 1: Uložit atyp – skříň se spotřebičem v přihrádce, bez pracovní desky; záložka Skříně`, async () => {
    const a = project(0);
    const k = kitchen(a);
    const store = lib();
    const e = await save(a, store, k.k1, 'Skříň s troubou');
    const r = parseAtypEntry(e);
    if (!r.ok) throw new Error(r.error);
    expect(r.entry.kind).toBe('cabinet');
    expect(Object.keys(r.entry.package.model.cabinets)).toEqual([k.k1]);
    expect(Object.keys(r.entry.package.model.items)).toEqual([k.oven]);
    expect(r.entry.package.model.worktops).toEqual({});
    expect(a.model.cabinets[k.k1]!.library).toMatchObject({
      itemId: r.entry.id,
      version: 1,
      name: 'Skříň s troubou',
    });
    expect((await store.list()).map((s) => ('kind' in s ? s.kind : s.broken))).toEqual(['cabinet']);
  });

  it(`${N} 2, 4: Uložit sestavu a vložit do jiného projektu – kusy, sokl, deska, trouba; nové označení`, async () => {
    const a = project(0);
    const k = kitchen(a);
    const e = await save(a, lib(), k.aid, 'Kuchyň Novák');
    const b = project(1);
    b.run('cabinet.create', {
      storeyId: b.storeyId,
      point: { x: 5000, y: 0 },
      width: 600,
      height: 870,
      depth: 600,
    });
    const before = b.editor.model;
    const [aid] = b.run('atypLibrary.place', { entry: e, storeyId: b.storeyId, point: { x: 2000, y: 2000 } });
    const as = b.model.furnitureAssemblies[aid!]!;
    expect(as.memberIds).toHaveLength(3);
    expect(as.mark).toBe('A02');
    expect(as.library).toMatchObject({ name: 'Kuchyň Novák', version: 1 });
    const shared = Object.values(b.model.cabinets).filter((c) => c.shared?.assemblyId === aid);
    expect(shared.map((c) => c.shared!.kind)).toEqual(['plinth']);
    expect(Object.values(b.model.worktops).map((w) => w.cabinetIds.length)).toEqual([3]);
    expect(Object.values(b.model.items)).toHaveLength(1);
    expect(errors(b.model)).toEqual([]);
    b.editor.undo();
    expect(b.editor.model).toBe(before);
  });

  it(`${N} 4: natočení o 90° otočí sestavu kolem bodu vložení`, async () => {
    const a = project(0);
    const k = kitchen(a);
    const e = await save(a, lib(), k.aid, 'Kuchyň');
    const b = project(1);
    const [aid] = b.run('atypLibrary.place', {
      entry: e,
      storeyId: b.storeyId,
      point: { x: 0, y: 0 },
      rotation: 90,
    });
    const ms = b.model.furnitureAssemblies[aid!]!.memberIds.map((id) => b.model.cabinets[id]!);
    expect(ms.map((c) => c.angle)).toEqual([90, 90, 90]);
    expect(ms.map((c) => Math.round(c.position.y))).toEqual([-900, -300, 300]);
    expect(errors(b.model)).toEqual([]);
  });

  it(`${N} 5, 6: nová verze se stejným názvem; Aktualizovat ponechá místo, označení a stav`, async () => {
    const a = project(0);
    const k = kitchen(a);
    const store = lib();
    const e1 = await save(a, store, k.aid, 'Kuchyň');
    const b = project(1);
    const [aid] = b.run('atypLibrary.place', {
      entry: e1,
      storeyId: b.storeyId,
      point: { x: 3000, y: 1000 },
      rotation: 90,
      status: 'existing',
    });
    const first = () => b.model.cabinets[b.model.furnitureAssemblies[aid!]!.memberIds[0]!]!;
    const pose = { position: first().position, angle: first().angle };
    a.run('cabinet.setCorpus', { cabinetId: k.ids[2], width: 800 });
    const e2 = await save(a, store, k.aid, 'Kuchyň', String(e1['id']));
    expect(e2['version']).toBe(2);
    const before = b.editor.model;
    b.run('atypLibrary.update', { id: aid, entry: e2 });
    const as = b.model.furnitureAssemblies[aid!]!;
    expect(as).toMatchObject({ mark: 'A01', status: 'existing', library: { version: 2 } });
    expect({ position: first().position, angle: first().angle }).toEqual(pose);
    expect(as.memberIds.map((id) => b.model.cabinets[id]!.corpus?.width)).toEqual([600, 600, 800]);
    expect(Object.values(b.model.cabinets)).toHaveLength(4);
    expect(Object.values(b.model.worktops)).toHaveLength(1);
    expect(errors(b.model)).toEqual([]);
    b.editor.undo();
    expect(b.editor.model).toBe(before);
  });

  it(`${N} 6: Aktualizovat atyp ponechá polohu, označení i spotřebič jen z knihovny`, async () => {
    const a = project(0);
    const k = kitchen(a);
    const store = lib();
    const e1 = await save(a, store, k.k1, 'Skříň');
    const b = project(1);
    const [id] = b.run('atypLibrary.place', { entry: e1, storeyId: b.storeyId, point: { x: 100, y: 200 } });
    a.run('cabinet.setCorpus', { cabinetId: k.k1, height: 900 });
    const e2 = await save(a, store, k.k1, 'Skříň', String(e1['id']));
    b.run('atypLibrary.update', { id, entry: e2 });
    expect(b.model.cabinets[id!]).toMatchObject({ position: { x: 100, y: 200 }, mark: 'A01' });
    expect(b.model.cabinets[id!]!.corpus?.height).toBe(900);
    expect(Object.values(b.model.items)).toHaveLength(1);
    expect(errors(b.model)).toEqual([]);
  });

  it(`${N} 3, 7: export a import knihovny; poškozený soubor s důvodem; neznámé pole = česká chyba`, async () => {
    const a = project(0);
    const k = kitchen(a);
    const store = lib();
    await save(a, store, k.k1, 'Skříň');
    await save(a, store, k.aid, 'Kuchyň');
    const text = await store.exportText();
    const other = lib();
    expect(await other.importText(text)).toMatchObject({ added: ['Kuchyň', 'Skříň'], broken: [] });
    const first = (await other.list())[0]!;
    const r = 'id' in first ? await other.read(first.id) : null;
    if (!r?.ok) throw new Error('položka se nenačetla');
    const e = asJson(entryObject(r.entry));
    expect(parseAtypEntry({ ...e, barva: 1 })).toEqual({
      ok: false,
      error: 'Atyp v knihovně je poškozený: neznámé pole „barva“',
    });
    type L = { categories: { name: string; count: number }[]; entries: { name: string; category: string }[] };
    const q = a.query<L>('atypLibrary.list', { library: JSON.parse(text) });
    expect(q.entries.map((x) => [x.name, x.category])).toEqual([
      ['Kuchyň', 'Sestavy'],
      ['Skříň', 'Skříně'],
    ]);
    expect(q.categories.slice(0, 3)).toEqual([
      { name: 'Skříně', count: 1 },
      { name: 'Stoly', count: 0 },
      { name: 'Sestavy', count: 1 },
    ]);
  });
});
