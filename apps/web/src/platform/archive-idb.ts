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
    const all = await tx(STORES.versions, 'readonly', (s) => s.index('key').getAll(IDBKeyRange.only(key)));
    return ((all ?? []) as ArchiveVersion[]).map(info);
  },
  async getVersion(id) {
    return (await tx(STORES.versions, 'readonly', (s) => s.get(id))) as ArchiveVersion | undefined;
  },
  async putVersion(v) {
    await tx(STORES.versions, 'readwrite', (s) => s.put(v)).catch((e: unknown) => {
      throw asQuota(e);
    });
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
