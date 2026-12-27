// Letecké snímky v prohlížeči vedle verzí projektu (persistence/archive-images.ts). Samostatná databáze: náhled
// a hotový web sdílejí jednu doménu, a kdyby náhled zvedl verzi databáze projektů, hotový web by ji neotevřel.
import { QuotaError, type ArchiveImages } from '@bim-light/core';
import { storageName } from './channel.ts';

const DB = storageName('bim-light-snimky');
const STORE = 'snimky';

const result = <T>(req: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB: chyba'));
  });

/** Jedna práce = jedno spojení; snímky se čtou a píšou zřídka. */
async function run<T>(mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const open = indexedDB.open(DB, 1);
  open.onupgradeneeded = () => open.result.createObjectStore(STORE);
  const db = await result(open);
  try {
    const t = db.transaction(STORE, mode);
    const done = new Promise<void>((resolve, reject) => {
      t.oncomplete = () => resolve();
      t.onabort = () => reject(t.error ?? new Error('IndexedDB: transakce přerušena'));
    });
    const [value] = await Promise.all([result(work(t.objectStore(STORE))), done]);
    return value;
  } catch (e) {
    throw e instanceof DOMException && e.name === 'QuotaExceededError' ? new QuotaError() : e;
  } finally {
    db.close();
  }
}

const ofProject = (key: string) => IDBKeyRange.bound(`${key}/`, `${key}/\uffff`);

export const idbImages: ArchiveImages = {
  keys: async (project) => (await run('readonly', (s) => s.getAllKeys(ofProject(project)))) as string[],
  get: async (key) => (await run('readonly', (s) => s.get(key))) as string | undefined,
  put: async (key, data) => void (await run('readwrite', (s) => s.put(data, key))),
  remove: async (key) => void (await run('readwrite', (s) => s.delete(key))),
  removeProject: async (project) => void (await run('readwrite', (s) => s.delete(ofProject(project)))),
};
