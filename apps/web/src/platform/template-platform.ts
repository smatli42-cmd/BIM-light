// Šablony projektu v prohlížeči (návrh šablon a pohledů 4.3, základ 13): rozhraní Platform jádra nad úložištěm
// `sablony` v IndexedDB (klíč = cesta „sablony/<id>.bimtpl“). Jádro (TemplateStore) neví, že jde o prohlížeč;
// Tauri později dodá složku v dokumentech. Obnovit rozhraní šablony nesmaže (jiná databáze než nastavení).
import { TemplateStore, type Platform } from '@bim-light/core';
import { STORES, tx } from './idb.ts';
import { localFonts } from './browser.ts';

const store = STORES.templates;

export const idbTemplatePlatform: Platform = {
  async readText(path) {
    const text = await tx<unknown>(store, 'readonly', (s) => s.get(path));
    if (typeof text !== 'string') throw new Error(`Šablona ${path} není v prohlížeči`);
    return text;
  },
  // Jeden zápis v jedné transakci: buď je celý, nebo vůbec (IndexedDB je atomická).
  writeTextAtomic: async (path, text) => void (await tx(store, 'readwrite', (s) => s.put(text, path))),
  writeBytes: () => Promise.reject(new Error('Šablony jsou textové soubory')),
  exists: async (path) =>
    (await tx<IDBValidKey | undefined>(store, 'readonly', (s) => s.getKey(path))) !== undefined,
  async list(dir) {
    const keys = (await tx<IDBValidKey[]>(store, 'readonly', (s) => s.getAllKeys())) ?? [];
    const prefix = `${dir}/`;
    return keys
      .map(String)
      .filter((k) => k.startsWith(prefix) && !k.slice(prefix.length).includes('/'))
      .map((k) => k.slice(prefix.length));
  },
  remove: async (path) => void (await tx(store, 'readwrite', (s) => s.delete(path))),
  now: () => new Date(),
  listFonts: () => localFonts(),
  readFont: () => Promise.resolve([]),
};

/** Šablony uložené v tomto prohlížeči. */
export const browserTemplates = new TemplateStore(idbTemplatePlatform);
