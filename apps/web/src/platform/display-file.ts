// Balíček zobrazení (styly, vrstvy, pravidla, pera) jako soubor JSON: výběr a uložení v prohlížeči.
import { cancelled, download, hasFileAccess, pickers, pickWithInput, writeHandle } from './files-browser.ts';

const TYPES = [{ description: 'Balíček zobrazení BIM-light', accept: { 'application/json': ['.json'] } }];

export interface DisplayFiles {
  /** Obsah vybraného souboru; null = uživatel výběr zrušil. */
  open(): Promise<string | null>;
  /** false = uživatel uložení zrušil. */
  save(suggestedName: string, text: string): Promise<boolean>;
}

export const browserDisplayFiles: DisplayFiles = {
  async open() {
    if (!hasFileAccess()) {
      const file = await pickWithInput('.json,application/json', 'display-file-input');
      return file ? await file.text() : null;
    }
    try {
      const [h] = (await pickers().showOpenFilePicker?.({ types: TYPES })) ?? [];
      return h ? await (await h.getFile()).text() : null;
    } catch (e) {
      if (cancelled(e)) return null;
      throw e;
    }
  },
  async save(suggestedName, text) {
    if (!hasFileAccess()) return (download(suggestedName, text), true);
    try {
      const h = await pickers().showSaveFilePicker?.({ suggestedName, types: TYPES });
      if (h) await writeHandle(h, text);
      return !!h;
    } catch (e) {
      if (cancelled(e)) return false;
      throw e;
    }
  },
};
