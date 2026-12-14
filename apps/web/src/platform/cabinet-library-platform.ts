// Vlastní knihovna skříní v prohlížeči (docs/STAV-nabytek-knihovna.md): jádro (CabinetLibraryStore) nad stejným
// úložištěm IndexedDB jako šablony projektu, klíče „skrine/<id>.bimskr“ (seznam šablon bere jen „sablony/“).
// Soubor exportu `.bimskrine` přes dialogy souborů (záloha, jiný počítač).
import { CabinetLibraryStore, CABINET_ENTRY_EXTENSION, CABINET_LIBRARY_EXTENSION } from '@bim-light/core';
import { cancelled, download, hasFileAccess, pickers, pickWithInput, writeHandle } from './files-browser.ts';
import { idbTemplatePlatform } from './template-platform.ts';

/** Knihovna skříní uložená v tomto prohlížeči. */
export const browserCabinetLibrary = new CabinetLibraryStore(idbTemplatePlatform);

const TYPES = [
  {
    description: 'Knihovna skříní BIM-light',
    accept: { 'application/json': [CABINET_LIBRARY_EXTENSION, CABINET_ENTRY_EXTENSION] },
  },
];

/** Stáhne export knihovny; vrací název, null = zrušeno. */
export async function saveCabinetLibraryFile(suggestedName: string, text: string): Promise<string | null> {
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

/** Vybere soubor knihovny; vrací text, null = zrušeno. */
export async function openCabinetLibraryFile(): Promise<string | null> {
  if (hasFileAccess()) {
    try {
      const [h] = (await pickers().showOpenFilePicker?.({ types: TYPES })) ?? [];
      return h ? await (await h.getFile()).text() : null;
    } catch (e) {
      if (cancelled(e)) return null;
      throw e;
    }
  }
  const accept = `${CABINET_LIBRARY_EXTENSION},${CABINET_ENTRY_EXTENSION},application/json`;
  const file = await pickWithInput(accept, 'cabinet-library-file-input');
  return file ? await file.text() : null;
}
