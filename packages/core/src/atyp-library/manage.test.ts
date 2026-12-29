// Knihovna nábytku A5b-1 (maketa docs/maketa-moje-atypy.md body 1, 4, 5): kategorie, uložení jako nová verze
// nebo nová položka, správa (přejmenovat, přesunout, duplikovat, smazat, kategorie), náhled dlaždice.
import { describe, expect, it } from 'vitest';
import { project } from '../clipboard/testing.ts';
import type { Id } from '../ids/index.ts';
import { MemoryPlatform } from '../persistence/memory-platform.ts';
import { atypUsage } from '../furniture/library-link.ts';
import { DEFAULT_CATEGORIES, defaultCategory, freeName } from './categories.ts';
import { manageAtypLibrary, type AtypLibraryData } from './manage.ts';
import { atypEntryPreview } from './preview.ts';
import { AtypLibraryStore } from './store.ts';
import type { AtypEntry, AtypKind } from './types.ts';

const M = 'maketa-moje-atypy';
const now = new Date('2026-12-21T10:00:00Z');
const store = () => new AtypLibraryStore(new MemoryPlatform(() => now));

function cabinetPack() {
  const p = project(0);
  const [id] = p.run('cabinet.create', {
    storeyId: p.storeyId,
    point: { x: 0, y: 0 },
    width: 600,
    height: 870,
    depth: 600,
  });
  const r = JSON.parse(JSON.stringify(p.query('atypLibrary.pack', { id: id as Id }))) as {
    kind: AtypKind;
    package: AtypEntry['package'];
  };
  return r;
}

describe(M, () => {
  it(`${M} 1: výchozí kategorie podle druhu; volný název „… (2)“`, () => {
    expect(DEFAULT_CATEGORIES).toEqual(['Skříně', 'Stoly', 'Sestavy', 'Kuchyň spodní', 'Kuchyň horní']);
    expect(defaultCategory('cabinet')).toBe('Skříně');
    expect(defaultCategory('assembly')).toBe('Sestavy');
    expect(freeName(['Skříň', 'Skříň (2)'], 'Skříň')).toBe('Skříň (3)');
  });

  it(`${M} 4: stejný název → nová verze (výchozí), nebo nová položka „… (2)“; kategorie zůstává`, async () => {
    const s = store();
    const r = cabinetPack();
    const a = await s.save(r.package, { name: 'Botník', kind: r.kind, category: 'Předsíň' });
    const b = await s.save(r.package, { name: 'Botník', kind: r.kind });
    expect([b.id, b.version, b.category]).toEqual([a.id, 2, 'Předsíň']);
    const c = await s.save(r.package, { name: 'Botník', kind: r.kind, mode: 'new' });
    expect([c.id !== a.id, c.name, c.version]).toEqual([true, 'Botník (2)', 1]);
  });

  it(`${M} 5: správa – přesun do nové kategorie, duplikát, přejmenování, smazání; česká chyba`, async () => {
    const s = store();
    const r = cabinetPack();
    const a = await s.save(r.package, { name: 'Skříň', kind: r.kind });
    let lib: AtypLibraryData = { entries: [a], categories: [] };
    const ids = { newId: () => 'kopie', now: now.toISOString() };
    lib = manageAtypLibrary(lib, { op: 'move', id: a.id, category: 'Ložnice' }, ids);
    expect([lib.entries[0]!.category, lib.categories]).toEqual(['Ložnice', ['Ložnice']]);
    lib = manageAtypLibrary(lib, { op: 'duplicate', id: a.id }, ids);
    expect(lib.entries.map((e) => [e.id, e.name, e.version])).toEqual([
      [a.id, 'Skříň', 1],
      ['kopie', 'Skříň (2)', 1],
    ]);
    lib = manageAtypLibrary(lib, { op: 'rename', id: 'kopie', name: 'Šatník' }, ids);
    lib = manageAtypLibrary(lib, { op: 'delete', id: a.id }, ids);
    expect(lib.entries.map((e) => e.name)).toEqual(['Šatník']);
    expect(() => manageAtypLibrary(lib, { op: 'deleteCategory', name: 'Ložnice' }, ids)).toThrow(
      'není prázdná',
    );
    expect(() => manageAtypLibrary(lib, { op: 'deleteCategory', name: 'Skříně' }, ids)).toThrow('Výchozí');
    await s.manage({ op: 'createCategory', name: 'Dílna' });
    expect(await s.categories()).toEqual(['Dílna']);
  });

  it(`${M} 5: import souboru přinese i vlastní kategorie, také prázdné`, async () => {
    const [from, to] = [store(), store()];
    const r = cabinetPack();
    await from.save(r.package, { name: 'Botník', kind: r.kind, category: 'Předsíň' });
    await from.manage({ op: 'createCategory', name: 'Dílna' });
    await to.importText(await from.exportText());
    expect([...(await to.categories())].sort()).toEqual(['Dílna', 'Předsíň']);
  });

  it(`${M} 1: náhled dlaždice – kvádr skříně v mm`, async () => {
    const r = cabinetPack();
    const e = await store().save(r.package, { name: 'Skříň', kind: r.kind });
    const [p] = atypEntryPreview(e);
    expect([Math.round(p!.w), Math.round(p!.d), Math.round(p!.h)]).toEqual([600, 600, 870]);
  });
});

describe('maketa-moje-atypy / 1: odznak ve výkresu N×', () => {
  it('počítá skříně i sestavy s odkazem na položku', () => {
    const link = { itemId: 'a', version: 1, name: 'A' };
    const m = {
      cabinets: { c1: { library: link }, c2: {}, c3: { library: { ...link, itemId: 'b' } } },
      furnitureAssemblies: { s1: { library: link } },
    };
    expect(atypUsage(m, 'a')).toBe(2);
    expect(atypUsage(m, 'x')).toBe(0);
  });
});
