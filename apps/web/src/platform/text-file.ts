// Uložení a výběr textového souboru (.json a podobné) v prohlížeči: přes souborové API (Chrome, Edge), jinde
// stažení a výběr souboru. Společné pro šablony projektu, šablony předmětů a knihovnu Moje atypy.
import { cancelled, download, hasFileAccess, pickers, pickWithInput, writeHandle } from './files-browser.ts';

export interface TextFileKind {
  /** Název druhu v okně pro výběr souboru. */
  readonly description: string;
  readonly extension: string;
  /** Značka skrytého pole pro testy. */
  readonly testid: string;
}

const typesOf = (k: TextFileKind) => [
  { description: k.description, accept: { 'application/json': [k.extension] } },
];

/** Uloží text; vrátí jméno souboru, nebo null při zrušení. */
export async function saveTextFile(k: TextFileKind, suggestedName: string, text: string) {
  if (!hasFileAccess()) return (download(suggestedName, text), suggestedName);
  try {
    const h = await pickers().showSaveFilePicker?.({ suggestedName, types: typesOf(k) });
    if (!h) return null;
    await writeHandle(h, text);
    return h.name;
  } catch (e) {
    if (cancelled(e)) return null;
    throw e;
  }
}

/** Vybere soubor a vrátí jeho text, nebo null při zrušení. */
export async function openTextFile(k: TextFileKind): Promise<string | null> {
  if (hasFileAccess()) {
    try {
      const [h] = (await pickers().showOpenFilePicker?.({ types: typesOf(k) })) ?? [];
      return h ? await (await h.getFile()).text() : null;
    } catch (e) {
      if (cancelled(e)) return null;
      throw e;
    }
  }
  const file = await pickWithInput(`${k.extension},application/json`, k.testid);
  return file ? await file.text() : null;
}
