// Soubor se šablonou předmětu v prohlížeči (navrh-p2b-sablony PS8, základ 13): uložení a výběr .json přes
// souborové API (Chrome, Edge), jinde stažení a výběr souboru. Obsah čte a kontroluje jádro (itemTemplate.import).
import { TEMPLATE_FILE_EXTENSION } from '@bim-light/core';
import { cancelled, download, hasFileAccess, pickers, pickWithInput, writeHandle } from './files-browser.ts';

const TYPES = [
  { description: 'Šablona předmětu BIM-light', accept: { 'application/json': [TEMPLATE_FILE_EXTENSION] } },
];

/** Uloží text šablony; vrátí jméno souboru, nebo null při zrušení. */
export async function saveTemplateFile(suggestedName: string, text: string): Promise<string | null> {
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

/** Vybere soubor se šablonou a vrátí jeho text, nebo null při zrušení. */
export async function openTemplateFile(): Promise<string | null> {
  if (hasFileAccess()) {
    try {
      const [h] = (await pickers().showOpenFilePicker?.({ types: TYPES })) ?? [];
      return h ? await (await h.getFile()).text() : null;
    } catch (e) {
      if (cancelled(e)) return null;
      throw e;
    }
  }
  const file = await pickWithInput(`${TEMPLATE_FILE_EXTENSION},application/json`, 'template-file-input');
  return file ? await file.text() : null;
}
