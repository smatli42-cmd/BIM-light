// Úložiště verzí projektu v IndexedDB (sekce 17a, rozhraní ArchiveStore z jádra). Kvóta a trvalé úložiště
// přes navigator.storage. Každý zápis je vlastní transakce: hotová verze, nebo žádná.
import {
  QuotaError,
  type ArchiveMeta,
  type ArchiveStore,
  type ArchiveVersion,
  type ArchiveVersionInfo,
} from '@bim-light/core';
import { deleteProject, STORES, tx } from './idb.ts';
import { idbImages } from './images-idb.ts';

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

const isText = (v: unknown) => typeof v === 'string';

/** Záznam projektu z databáze jen se správným tvarem (základ 35a, fronta 02-7). */
function parseMeta(data: unknown): ArchiveMeta | undefined {
  const m = data as Partial<ArchiveMeta> | null;
  const ok =
    !!m &&
    isText(m.key) &&
    isText(m.name) &&
    (m.head === null || isText(m.head)) &&
    isText(m.updatedAt) &&
    typeof m.dirty === 'boolean';
  if (!ok && data !== undefined) console.warn('[projekty v prohlížeči] poškozený záznam se vynechal', data);
  return ok ? (m as ArchiveMeta) : undefined;
}

export const idbArchive: ArchiveStore = {
  async listMeta() {
    const all = (await tx(STORES.meta, 'readonly', (s) => s.getAll())) ?? [];
    return (all as unknown[]).flatMap((m) => parseMeta(m) ?? []);
  },
  async getMeta(key) {
    return parseMeta(await tx(STORES.meta, 'readonly', (s) => s.get(key)));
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
  images: idbImages,
  async removeProject(key) {
    await deleteProject(key);
    // Projekt už je pryč; zbylý snímek nevadí a příště se uklidí.
    await idbImages.removeProject(key).catch(() => undefined);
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
