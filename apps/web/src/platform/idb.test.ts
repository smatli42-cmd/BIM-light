import { afterEach, describe, expect, it, vi } from 'vitest';

interface FakeDb {
  closed: boolean;
  onclose?: () => void;
  onversionchange?: () => void;
  transaction: (stores: string | string[], mode: string) => unknown;
}

// Falešná IndexedDB: každé otevření dá nové spojení; zavřené spojení transakci odmítne.
function fakeIndexedDb() {
  const opened: FakeDb[] = [];
  const open = () => {
    const db: FakeDb = {
      closed: false,
      transaction: () => {
        if (db.closed) throw new DOMException('spojení je zavřené', 'InvalidStateError');
        const t: { oncomplete?: () => void; objectStore: () => unknown } = { objectStore: () => ({}) };
        queueMicrotask(() => t.oncomplete?.());
        return t;
      },
    };
    opened.push(db);
    const req: { result: FakeDb; onsuccess?: () => void } = { result: db };
    queueMicrotask(() => req.onsuccess?.());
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
