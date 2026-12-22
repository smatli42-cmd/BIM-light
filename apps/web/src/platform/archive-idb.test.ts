import type { ArchiveVersion } from '@bim-light/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { idbArchive } from './archive-idb.ts';

// Falešné úložiště verzí: tx rovnou vrátí to, co vrátí operace nad ním.
const db = vi.hoisted(() => ({ rows: new Map<string, unknown>(), calls: [] as string[] }));

vi.mock('./idb.ts', () => {
  const rows = () => [...db.rows.values()] as { id: string; key: string }[];
  const store = {
    index: () => ({
      getAll: () => (db.calls.push('getAll'), rows()),
      getAllKeys: (r: string) =>
        rows()
          .filter((v) => v.key === r)
          .map((v) => v.id),
    }),
    get: (id: string) => (db.calls.push(`get ${id}`), db.rows.get(id)),
    put: (v: { id: string }) => void db.rows.set(v.id, v),
    delete: (id: string) => void db.rows.delete(id),
  };
  return {
    STORES: { meta: 'projekty', versions: 'verze', handles: 'soubory' },
    deleteProject: async () => undefined,
    tx: async (_s: string, _m: string, run: (s: unknown) => unknown) => run(store),
  };
});

vi.stubGlobal('IDBKeyRange', { only: (v: unknown) => v });

const version = (id: string): ArchiveVersion => ({
  id,
  key: 'p',
  createdAt: '2026-12-22T10:00:00.000Z',
  kind: 'auto',
  schemaVersion: 1,
  size: 4,
  text: 'text',
});

describe('fronta 02-4: seznam verzí nenačítá texty znovu', () => {
  beforeEach(() => (db.rows.clear(), (db.calls.length = 0)));

  it('fronta 02-4: verze z minula se přečte jednou, právě zapsaná vůbec', async () => {
    db.rows.set('p:1', version('p:1'));
    await idbArchive.listVersions('p');
    await idbArchive.putVersion(version('p:2'));
    const list = await idbArchive.listVersions('p');
    expect(list.map((v) => v.id)).toEqual(['p:1', 'p:2']);
    expect(list.some((v) => 'text' in v)).toBe(false);
    expect(db.calls).toEqual(['get p:1']);
  });

  it('fronta 02-4: smazaná verze ze seznamu zmizí', async () => {
    await idbArchive.putVersion(version('p:3'));
    await idbArchive.removeVersion('p:3');
    expect(await idbArchive.listVersions('p')).toEqual([]);
  });
});
