// Tenká obálka IndexedDB s Promise (základ 13: jen platforma sahá na API prohlížeče). Databáze projektů je
// oddělená od nastavení rozhraní (localStorage), takže Obnovit rozhraní projekty nikdy nesmaže (sekce 17a).
import { storageName } from './channel.ts';

export const DB_NAME = storageName('bim-light-projekty');
/** 2 = úložiště šablon projektu (SP3); upgrade jen přidává, projekty zůstanou. */
const DB_VERSION = 2;
export const STORES = {
  meta: 'projekty',
  versions: 'verze',
  handles: 'soubory',
  templates: 'sablony',
} as const;
type StoreName = (typeof STORES)[keyof typeof STORES];

let opening: Promise<IDBDatabase> | null = null;

const done = <T>(req: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB: chyba'));
  });

function upgrade(db: IDBDatabase) {
  if (!db.objectStoreNames.contains(STORES.meta)) db.createObjectStore(STORES.meta, { keyPath: 'key' });
  if (!db.objectStoreNames.contains(STORES.versions)) {
    const v = db.createObjectStore(STORES.versions, { keyPath: 'id' });
    v.createIndex('key', 'key');
  }
  if (!db.objectStoreNames.contains(STORES.handles)) db.createObjectStore(STORES.handles);
  if (!db.objectStoreNames.contains(STORES.templates)) db.createObjectStore(STORES.templates);
}

export function openDb(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') return Promise.reject(new Error('Prohlížeč nemá IndexedDB'));
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => upgrade(req.result);
    req.onsuccess = () => {
      // Nová verze programu v jiné kartě zvedá verzi databáze: tato karta spojení pustí (jinak by ji
      // zablokovala); další zápis databázi otevře znovu.
      req.result.onversionchange = () => {
        req.result.close();
        opening = null;
      };
      // Spojení zavřel prohlížeč (smazaná data, chyba disku): další zápis otevře nové (fronta 02-8).
      req.result.onclose = () => (opening = null);
      resolve(req.result);
    };
    req.onerror = () => reject(req.error ?? new Error('IndexedDB se nepodařilo otevřít'));
    req.onblocked = () => reject(new Error('IndexedDB je zablokovaná jinou záložkou'));
  }).catch((e: unknown) => {
    opening = null;
    throw e;
  });
  return opening;
}

/** Transakce; na spojení, které prohlížeč mezitím zavřel, ho jednou otevře znovu (fronta 02-8). */
async function transaction(stores: StoreName | StoreName[], mode: IDBTransactionMode) {
  const db = await openDb();
  try {
    return db.transaction(stores, mode);
  } catch (e) {
    if (!(e instanceof DOMException) || e.name !== 'InvalidStateError') throw e;
    opening = null;
    return (await openDb()).transaction(stores, mode);
  }
}

/** Jedna transakce nad jedním úložištěm; zápis je hotový až po `complete` transakce. */
export async function tx<T>(
  store: StoreName,
  mode: IDBTransactionMode,
  run: (s: IDBObjectStore) => IDBRequest<T> | undefined,
): Promise<T | undefined> {
  const t = await transaction(store, mode);
  return new Promise<T | undefined>((resolve, reject) => {
    const req = run(t.objectStore(store));
    let result: T | undefined;
    if (req) void done(req).then((r) => (result = r), reject);
    t.oncomplete = () => resolve(result);
    t.onerror = () => reject(t.error ?? new Error('IndexedDB: transakce selhala'));
    t.onabort = () => reject(t.error ?? new Error('IndexedDB: transakce přerušena'));
  });
}

/** Smaže projekt (verze, záznam, odkaz na soubor) jednou transakcí: buď všechno, nebo nic (fronta 02-9). */
export async function deleteProject(key: string) {
  const t = await transaction([STORES.versions, STORES.meta, STORES.handles], 'readwrite');
  await new Promise<void>((resolve, reject) => {
    const req = t.objectStore(STORES.versions).index('key').openCursor(IDBKeyRange.only(key));
    req.onsuccess = () => {
      const c = req.result;
      if (!c) return;
      c.delete();
      c.continue();
    };
    t.objectStore(STORES.meta).delete(key);
    t.objectStore(STORES.handles).delete(key);
    t.oncomplete = () => resolve();
    t.onerror = () => reject(t.error ?? new Error('IndexedDB: mazání selhalo'));
    t.onabort = () => reject(t.error ?? new Error('IndexedDB: mazání přerušeno'));
  });
}
