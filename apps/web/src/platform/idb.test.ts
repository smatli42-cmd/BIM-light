import { afterEach, describe, expect, it, vi } from 'vitest';

interface FakeDb {
  closed: boolean;
  onclose?: () => void;
  onversionchange?: () => void;
  transaction: (stores: string | string[], mode: string) => unknown;
}

// Události jdou přes setTimeout (jako v prohlížeči po mikroúlohách).
// Falešná IndexedDB: každé otevření dá nové spojení; zavřené spojení transakci odmítne.
function fakeIndexedDb() {
  const opened: FakeDb[] = [];
  const open = () => {
    const db: FakeDb = {
      closed: false,
      transaction: () => {
        if (db.closed) throw new DOMException('spojení je zavřené', 'InvalidStateError');
        const t: { oncomplete?: () => void; objectStore: () => unknown } = { objectStore: () => ({}) };
        setTimeout(() => t.oncomplete?.());
        return t;
      },
    };
    opened.push(db);
    const req: { result: FakeDb; onsuccess?: () => void } = { result: db };
    setTimeout(() => req.onsuccess?.());
    return req;
  };
  vi.stubGlobal('indexedDB', { open });
  return opened;
}

const load = async () => (vi.resetModules(), await import('./idb.ts'));

describe('fronta 02-8: zavřené spojení s IndexedDB se otevře znovu', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('fronta 02-8: prohlížeč spojení zavře (událost close) → další zápis otevře nové', async () => {
    const opened = fakeIndexedDb();
    const { tx, STORES } = await load();
    await tx(STORES.meta, 'readwrite', () => undefined);
    opened[0]!.closed = true;
    opened[0]!.onclose?.();
    await tx(STORES.meta, 'readwrite', () => undefined);
    expect(opened).toHaveLength(2);
  });

  it('fronta 02-8: spojení zavřené bez události → zápis ho otevře znovu a projde', async () => {
    const opened = fakeIndexedDb();
    const { tx, STORES } = await load();
    await tx(STORES.meta, 'readwrite', () => undefined);
    opened[0]!.closed = true;
    await expect(tx(STORES.meta, 'readwrite', () => undefined)).resolves.toBeUndefined();
    expect(opened).toHaveLength(2);
  });
});

describe('fronta 02-9: projekt se maže v jedné transakci', () => {
  afterEach(() => vi.unstubAllGlobals());

  // Falešná databáze, která si pamatuje transakce a umí jednu přerušit (nic se pak nesmaže).
  function fakeRemoval(abort: boolean) {
    const log: string[] = [];
    const db = {
      transaction: (stores: string[]) => {
        log.push(`transakce ${[stores].flat().join('+')}`);
        const t: Record<string, unknown> = { error: null };
        t.objectStore = (name: string) => ({
          delete: (key: string) => log.push(`${name} delete ${key}`),
          index: () => ({ openCursor: () => ({ result: null }) }),
        });
        setTimeout(() => ((abort ? t.onabort : t.oncomplete) as (() => void) | undefined)?.());
        return t;
      },
    };
    vi.stubGlobal('indexedDB', {
      open: () => {
        const req: { result: unknown; onsuccess?: () => void } = { result: db };
        setTimeout(() => req.onsuccess?.());
        return req;
      },
    });
    vi.stubGlobal('IDBKeyRange', { only: (v: unknown) => v });
    return log;
  }

  it('fronta 02-9: verze, záznam i odkaz na soubor jedou spolu', async () => {
    const log = fakeRemoval(false);
    const { deleteProject } = await load();
    await deleteProject('p');
    expect(log).toEqual(['transakce verze+projekty+soubory', 'projekty delete p', 'soubory delete p']);
  });

  it('fronta 02-9: přerušená transakce = chyba, ne visící slib', async () => {
    fakeRemoval(true);
    const { deleteProject } = await load();
    await expect(deleteProject('p')).rejects.toThrow('přerušen');
  });
});
