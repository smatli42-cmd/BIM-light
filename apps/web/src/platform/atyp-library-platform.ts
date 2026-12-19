// Knihovna Moje atypy v prohlížeči (A5b 3, Rozhodl Code A5b-2): jádro (AtypLibraryStore) nad stejným úložištěm
// IndexedDB jako šablony projektu, klíče „atypy/<id>.json“ (seznam šablon bere jen „sablony/“). Export a import
// souboru `.json` přes dialogy souborů (záloha, jiný počítač).
import { AtypLibraryStore, ATYP_FILE_EXTENSION } from '@bim-light/core';
import { cancelled, download, hasFileAccess, pickers, pickWithInput, writeHandle } from './files-browser.ts';
import { idbTemplatePlatform } from './template-platform.ts';

/** Knihovna Moje atypy uložená v tomto prohlížeči. */
export const browserAtypLibrary = new AtypLibraryStore(idbTemplatePlatform);

const TYPES = [
  { description: 'Moje atypy BIM-light', accept: { 'application/json': [ATYP_FILE_EXTENSION] } },
];

/** Uloží export do souboru; vrací název, null = zrušeno. */
export async function saveAtypLibraryFile(suggestedName: string, text: string): Promise<string | null> {
  if (!hasFileAccess()) return (download(suggestedName, text), suggestedName);
  try {
    const h = await pickers().showSaveFilePicker?.({ suggestedName, types: TYPES });
    if (!h) return null;
    await writeHandle(h, text);
    return h.name;
  } catch (e) {
    if (cancelled(e)) return null;
    throw e;
  }
}

/** Vybere soubor knihovny nebo položky; vrací text, null = zrušeno. */
export async function openAtypLibraryFile(): Promise<string | null> {
  if (hasFileAccess()) {
    try {
      const [h] = (await pickers().showOpenFilePicker?.({ types: TYPES })) ?? [];
      return h ? await (await h.getFile()).text() : null;
    } catch (e) {
      if (cancelled(e)) return null;
      throw e;
    }
  }
  const file = await pickWithInput(`${ATYP_FILE_EXTENSION},application/json`, 'atyp-library-file-input');
  return file ? await file.text() : null;
}
