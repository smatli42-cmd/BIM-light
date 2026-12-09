// Soubor šablony `.bimtpl` v prohlížeči (Šablony… › Stáhnout / Nahrát ze souboru) a výchozí šablona v uloženém
// nastavení (základ 35: verze a kontrola tvaru). Klíč začíná `bim-light.project`, takže Obnovit rozhraní volbu
// výchozí šablony nesmaže – patří k datům práce, ne ke vzhledu rozhraní.
import { TEMPLATE_EXTENSION } from '@bim-light/core';
import { cancelled, download, hasFileAccess, pickers, pickWithInput, writeHandle } from './files-browser.ts';
import { PROJECT_PREFIX, type StoredSpec } from './stored.ts';

/** Id výchozí šablony (Soubor › Nový ji má nahoře předvybranou); null = BIM-light – základní. */
export const DEFAULT_TEMPLATE: StoredSpec<string | null> = {
  key: `${PROJECT_PREFIX}.sablona-vychozi`,
  version: 1,
  fallback: () => null,
  parse: (data) => (data === null || (typeof data === 'string' && data.length > 0) ? data : undefined),
};

const TYPES = [{ description: 'Šablona BIM-light', accept: { 'application/json': [TEMPLATE_EXTENSION] } }];

/** Stáhne šablonu jako soubor; vrací název, null = zrušeno. */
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

/** Vybere soubor šablony; vrací text, null = zrušeno. */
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
  const file = await pickWithInput(`${TEMPLATE_EXTENSION},application/json`, 'template-file-input');
  return file ? await file.text() : null;
}

const SOURCE_TYPES = [
  {
    description: 'Projekt nebo šablona BIM-light',
    accept: { 'application/json': ['.bim', TEMPLATE_EXTENSION] },
  },
];

/** Vybere zdroj pro Převzít nastavení (projekt .bim nebo šablona .bimtpl); null = zrušeno. */
export async function openStandardsFile(): Promise<{ name: string; text: string } | null> {
  if (hasFileAccess()) {
    try {
      const [h] = (await pickers().showOpenFilePicker?.({ types: SOURCE_TYPES })) ?? [];
      return h ? { name: h.name, text: await (await h.getFile()).text() } : null;
    } catch (e) {
      if (cancelled(e)) return null;
      throw e;
    }
  }
  const file = await pickWithInput(`.bim,${TEMPLATE_EXTENSION},application/json`, 'standards-file-input');
  return file ? { name: file.name, text: await file.text() } : null;
}
