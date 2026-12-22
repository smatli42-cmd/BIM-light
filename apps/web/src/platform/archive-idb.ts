// Úložiště verzí projektu v IndexedDB (sekce 17a, rozhraní ArchiveStore z jádra). Kvóta a trvalé úložiště
// přes navigator.storage. Každý zápis je vlastní transakce: hotová verze, nebo žádná.
import {
  QuotaError,
  type ArchiveMeta,
  type ArchiveStore,
  type ArchiveVersion,
  type ArchiveVersionInfo,
} from '@bim-light/core';
import { deleteByIndex, STORES, tx } from './idb.ts';

const asQuota = (e: unknown) => {
  if (e instanceof DOMException && e.name === 'QuotaExceededError') return new QuotaError();
  return e;
};

const info = ({ text: _text, ...rest }: ArchiveVersion): ArchiveVersionInfo => rest;

/** Popisy verzí bez textu. Zapsaná verze se už nemění, takže se podruhé z databáze nečte (fronta 02-4). */
const known = new Map<string, ArchiveVersionInfo>();

async function versionInfo(id: string) {
  const cached = known.get(id);
  if (cached) return cached;
  const v = (await tx(STORES.versions, 'readonly', (s) => s.get(id))) as ArchiveVersion | undefined;
  if (v) known.set(id, info(v));
  return v && info(v);
}

export const idbArchive: ArchiveStore = {
  async listMeta() {
    return ((await tx(STORES.meta, 'readonly', (s) => s.getAll())) ?? []) as ArchiveMeta[];
  },
  async getMeta(key) {
    return (await tx(STORES.meta, 'readonly', (s) => s.get(key))) as ArchiveMeta | undefined;
  },
  async putMeta(meta) {
    await tx(STORES.meta, 'readwrite', (s) => s.put(meta)).catch((e: unknown) => {
      throw asQuota(e);
    });
  },
  async listVersions(key) {
    const ids = await tx(STORES.versions, 'readonly', (s) =>
      s.index('key').getAllKeys(IDBKeyRange.only(key)),
    );
    const list: ArchiveVersionInfo[] = [];
    for (const id of (ids ?? []) as string[]) {
      const v = await versionInfo(id);
      if (v) list.push(v);
    }
    return list;
  },
  async getVersion(id) {
    return (await tx(STORES.versions, 'readonly', (s) => s.get(id))) as ArchiveVersion | undefined;
  },
  async putVersion(v) {
    await tx(STORES.versions, 'readwrite', (s) => s.put(v)).catch((e: unknown) => {
      throw asQuota(e);
    });
    known.set(v.id, info(v));
  },
  async removeVersion(id) {
    await tx(STORES.versions, 'readwrite', (s) => s.delete(id));
  },
  async removeProject(key) {
    await deleteByIndex(STORES.versions, 'key', key);
    await tx(STORES.meta, 'readwrite', (s) => s.delete(key));
    await tx(STORES.handles, 'readwrite', (s) => s.delete(key));
  },
  async estimate() {
    const e = await navigator.storage?.estimate?.();
    return e?.quota ? { usage: e.usage ?? 0, quota: e.quota } : undefined;
  },
  async persist() {
    if (await navigator.storage?.persisted?.()) return true;
    return (await navigator.storage?.persist?.()) ?? false;
  },
};
