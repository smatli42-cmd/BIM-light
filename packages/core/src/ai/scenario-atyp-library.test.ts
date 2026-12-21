// AI scénář – Moje atypy (navrh-atyp-nabytek-2 3.13, A5b 8): AI postaví kuchyňskou sestavu, zabalí ji
// (atypLibrary.pack), označí odkazem na položku knihovny (atypLibrary.save), vloží do druhého projektu
// (atypLibrary.place), po úpravě v knihovně aktualizuje (atypLibrary.update) a přečte záložky (atypLibrary.list).
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

const P = 'navrh-atyp-nabytek-2 3.13 / A5b 8';

interface Pack {
  kind: string;
  package: unknown;
}
interface Assembly {
  id: string;
  mark: string;
  memberIds: string[];
  library?: { itemId: string; version: number; name: string };
}

function kitchen(c: ReturnType<typeof start>) {
  const box = (x: number) =>
    must(
      c.ai.call<string[]>('cabinet.create', {
        storeyId: c.storeyId,
        point: { x, y: 0 },
        ...{ width: 600, height: 870, depth: 600, plinth: 100 },
      })[0],
    );
  const ids = [box(0), box(600), box(1200)];
  c.ai.call('worktop.create', { cabinetIds: ids });
  const [aid] = c.ai.call<string[]>('assembly.create', { memberIds: ids, name: 'Kuchyň' });
  c.ai.call('assembly.addSharedPart', { assemblyId: aid, kind: 'plinth' });
  return { ids, aid: must(aid) };
}

const entry = (p: Pack, version: number) => ({
  format: 'bim-light-atyp',
  id: 'kuchyn-novak',
  name: 'Kuchyň Novák',
  kind: p.kind,
  version,
  savedAt: '2026-12-19T10:00:00.000Z',
  package: p.package,
});

describe(`AI scénář: ${P} / Moje atypy`, () => {
  it(`${P}: sestava → pack → save → place v jiném projektu → update na verzi 2 → list`, () => {
    const a = start();
    const k = kitchen(a);
    const p1 = a.ai.call<Pack>('atypLibrary.pack', { id: k.aid });
    expect(p1.kind).toBe('assembly');
    a.ai.call('atypLibrary.save', { id: k.aid, itemId: 'kuchyn-novak', name: 'Kuchyň Novák', version: 1 });

    const b = start();
    const [aid] = b.ai.call<string[]>('atypLibrary.place', {
      entry: entry(p1, 1),
      storeyId: b.storeyId,
      point: { x: 2000, y: 1000 },
      rotation: 90,
    });
    const placed = must(b.ai.call<Assembly[]>('assembly.list').find((x) => x.id === aid));
    expect(placed.library).toMatchObject({ itemId: 'kuchyn-novak', version: 1, name: 'Kuchyň Novák' });

    a.ai.call('cabinet.setCorpus', { cabinetId: k.ids[2], width: 800 });
    const p2 = a.ai.call<Pack>('atypLibrary.pack', { id: k.aid });
    b.ai.call('atypLibrary.update', { id: aid, entry: entry(p2, 2) });
    const after = must(b.ai.call<Assembly[]>('assembly.list').find((x) => x.id === aid));
    expect([after.mark, after.library?.version]).toEqual([placed.mark, 2]);

    const list = b.ai.call<{ entries: { category: string }[] }>('atypLibrary.list', {
      library: [entry(p2, 2)],
      category: 'Sestavy',
    });
    expect(list.entries.map((x) => x.category)).toEqual(['Sestavy']);
    const moved = b.ai.call<{ entries: { category: string }[] }>('atypLibrary.manage', {
      library: [entry(p2, 2)],
      op: 'move',
      id: 'kuchyn-novak',
      category: 'Kuchyň spodní',
    });
    expect(moved.entries.map((x) => x.category)).toEqual(['Kuchyň spodní']);
  });
});
