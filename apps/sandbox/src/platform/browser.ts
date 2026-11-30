// Rozhraní Platform v prohlížeči (základ 13). Zatím umí zápis jako stažení souboru a seznam písem;
// čtení a složky přijdou s ukládáním projektu (Tauri později nahradí celé rozhraní).
import type { Platform } from '@bim-light/core';

const unsupported = (what: string) => Promise.reject(new Error(`${what}: v prohlížeči zatím není`));

/** Zápis souboru = stažení; název souboru je poslední část cesty. */
function download(path: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = path.split('/').pop() ?? path;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const browserPlatform: Platform = {
  readText: () => unsupported('Čtení souboru'),
  writeTextAtomic: (path, text) => {
    download(path, text, path.endsWith('.ifc') ? 'application/x-step' : 'text/plain');
    return Promise.resolve();
  },
  exists: () => Promise.resolve(false),
  list: () => Promise.resolve([]),
  remove: () => unsupported('Mazání souboru'),
  now: () => new Date(),
  listFonts: () => localFonts(),
};

interface LocalFont {
  readonly family: string;
}

/**
 * Písma nainstalovaná ve Windows přes Local Font Access API (Chrome / Edge; prohlížeč se zeptá na povolení).
 * Bez API nebo bez povolení prázdný seznam.
 */
export async function localFonts(): Promise<readonly string[]> {
  const query = (window as { queryLocalFonts?: () => Promise<LocalFont[]> }).queryLocalFonts;
  if (!query) return [];
  try {
    const fonts = await query.call(window);
    return [...new Set(fonts.map((f) => f.family))].sort((a, b) => a.localeCompare(b, 'cs'));
  } catch {
    return [];
  }
}
