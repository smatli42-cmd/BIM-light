// Nálezy A5b-2 knihovny nábytku (docs/fronta-nalezu-2.md): falešné „Upraveno“ po otočení, import přes
// poškozený soubor, dvě položky souboru se stejným názvem, otisk kopie jednou na model.
import { describe, expect, it } from 'vitest';
import { contentHash } from './content-hash.ts';
import { applyImport, importPlan } from './import.ts';
import { atypCopies } from './link-state.ts';
import type { AtypLibraryData } from './manage.ts';
import { asJson, box, lib, project, save, type AtypEntry } from './revize-testing.ts';
import { AtypLibraryStore } from './store.ts';
import { ATYP_LIBRARY_DIR } from './types.ts';
import { MemoryPlatform } from '../persistence/memory-platform.ts';

const Q = 'fronta-nalezu-2 A5b-2';
const entry = (id: string, name: string, version = 1) =>
  ({
    id,
    name,
    kind: 'cabinet',
    category: 'Skříně',
    version,
    savedAt: '',
    package: {},
  }) as unknown as AtypEntry;
const data = (...entries: AtypEntry[]): AtypLibraryData => ({ entries, categories: [] });
const ids = (l: AtypLibraryData) => l.entries.map((e) => [e.id, e.name, e.version]);

describe(Q, () => {
  it(`${Q}: sestava s kusy na půl milimetru zůstane po otočení a posunu neupravená`, () => {
    const p = project(0);
    const a = box(p, 0, { width: 600.5 });
    const b = box(p, 600.5, { width: 450.5 });
    const [aid] = p.run('assembly.create', { memberIds: [a, b], name: 'S' });
    p.run('atypLibrary.save', { id: aid, itemId: 'K', name: 'S', version: 1 });
    const h = contentHash(p.model, aid!);
    const wrong: number[] = [];
    for (let i = 1; i <= 40; i++) {
      p.run('selection.transform', {
        cabinetIds: [a, b],
        rotate: { center: { x: 137.3 * i, y: -77.1 }, angleDeg: 17.3 },
      });
      if (contentHash(p.model, aid!) !== h) wrong.push(i);
    }
    expect(wrong).toEqual([]);
  });

  it(`${Q}: otisk kopií se pro stejný model nepočítá znovu`, () => {
    const p = project(0);
    const id = box(p, 0);
    p.run('atypLibrary.save', { id, itemId: 'K', name: 'S', version: 1 });
    expect(atypCopies(p.model, 'K')).toBe(atypCopies(p.model, 'K'));
    p.run('cabinet.setSpace', { cabinetId: id, path: [], shelves: 4 });
    expect(atypCopies(p.model, 'K').map((c) => c.edited)).toEqual([true]);
  });

  it(`${Q}: dvě položky souboru se stejným názvem se při Nahradit nepřepíšou navzájem`, () => {
    const incoming = [entry('a', 'Botník', 5), entry('b', 'Botník', 5)];
    // V knihovně nic: obě přibudou, druhá s číslem.
    const empty = applyImport(data(), incoming, {}, () => 'n');
    expect(ids(empty.library)).toEqual([
      ['a', 'Botník', 5],
      ['b', 'Botník (2)', 5],
    ]);
    // V knihovně jedna stejného názvu: první ji nahradí, druhá je nová – plán i provedení stejně.
    const have = data(entry('x', 'Botník'));
    expect(importPlan(have, incoming).map((r) => r.status)).toEqual(['newer', 'new']);
    expect(ids(applyImport(have, incoming, {}, () => 'n').library)).toEqual([
      ['x', 'Botník', 5],
      ['b', 'Botník (2)', 5],
    ]);
    // Stejné id má přednost před stejným názvem, i když je v souboru až druhé.
    const own = data(entry('b', 'Botník'));
    expect(importPlan(own, incoming).map((r) => r.status)).toEqual(['new', 'newer']);
    expect(ids(applyImport(own, incoming, {}, () => 'n').library).sort()).toEqual([
      ['a', 'Botník (2)', 5],
      ['b', 'Botník', 5],
    ]);
  });

  it(`${Q}: import nepřepíše poškozený soubor knihovny se stejným id – zůstane vedle a ohlásí se`, async () => {
    const p = project(0);
    const e = await save(p, lib(), box(p, 0), 'Skříň');
    const id = String(e['id']);
    const text = JSON.stringify(asJson(e));
    // Rozbitý text i soubor s čitelnou hlavičkou a poškozeným obsahem.
    const { package: _p, ...head } = e as unknown as AtypEntry;
    for (const bad of ['{rozbité', JSON.stringify({ format: 'bim-light-atyp', ...head, package: {} })]) {
      const platform = new MemoryPlatform(() => new Date('2026-12-27T10:00:00Z'));
      const store = new AtypLibraryStore(platform);
      await platform.writeTextAtomic(`${ATYP_LIBRARY_DIR}/${id}.json`, bad);
      const r = await store.importText(text);
      expect([r.added, r.kept.length]).toEqual([['Skříň'], 1]);
      expect((await store.read(id)).ok).toBe(true);
      const broken = (await store.list()).filter((x) => x.broken !== undefined);
      expect(broken.map((x) => x.file)).toEqual(r.kept);
      expect(await platform.readText(`${ATYP_LIBRARY_DIR}/${r.kept[0]}`)).toBe(bad);
      // Další import už nic nezálohuje a druhá porucha první zálohu nepřepíše.
      expect((await store.importText(text)).kept).toEqual([]);
      await platform.writeTextAtomic(`${ATYP_LIBRARY_DIR}/${id}.json`, 'zas');
      await store.importText(text);
      expect((await store.list()).filter((x) => x.broken !== undefined)).toHaveLength(2);
    }
  });
});
