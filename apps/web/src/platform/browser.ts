// Rozhraní Platform v prohlížeči (základ 13). Zatím umí zápis jako stažení souboru a seznam písem;
// čtení a složky přijdou s ukládáním projektu (Tauri později nahradí celé rozhraní).
import type { Platform, PlatformFont } from '@bim-light/core';
import { download as fetchBytes } from './download.ts';
import { basicCuts } from './font-style.ts';

const unsupported = (what: string) => Promise.reject(new Error(`${what}: v prohlížeči zatím není`));

/** Zápis souboru = stažení; název souboru je poslední část cesty. */
function download(path: string, data: BlobPart, type: string) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = path.split('/').pop() ?? path;
  a.click();
  // Odkaz drží déle: u víc souborů najednou se prohlížeč nejdřív zeptá na povolení.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export const browserPlatform: Platform = {
  readText: () => unsupported('Čtení souboru'),
  writeTextAtomic: (path, text) => {
    download(path, text, path.endsWith('.ifc') ? 'application/x-step' : 'text/plain');
    return Promise.resolve();
  },
  writeBytes: (path, bytes) => {
    download(
      path,
      bytes as Uint8Array<ArrayBuffer>,
      path.endsWith('.pdf') ? 'application/pdf' : 'application/octet-stream',
    );
    return Promise.resolve();
  },
  exists: () => Promise.resolve(false),
  list: () => Promise.resolve([]),
  remove: () => unsupported('Mazání souboru'),
  now: () => new Date(),
  listFonts: () => localFonts(),
  readFont: (family) => localFontFiles(family),
  download: (req) => fetchBytes(req),
};

interface LocalFont {
  readonly family: string;
  readonly style: string;
  blob(): Promise<Blob>;
}

/** Všechna písma systému; bez API nebo bez povolení prázdný seznam. */
async function query(): Promise<readonly LocalFont[]> {
  const ask = (window as { queryLocalFonts?: () => Promise<LocalFont[]> }).queryLocalFonts;
  try {
    return (await ask?.call(window)) ?? [];
  } catch {
    return [];
  }
}

/** Je písmo nainstalované? Prohlížeč to řekne bez povolení (ISOCPEUR jinak zastupuje osifont). */
function installed(family: string): boolean {
  const ctx = document.createElement('canvas').getContext('2d');
  if (!ctx) return false;
  const width = (fonts: string) => ((ctx.font = `40px ${fonts}`), ctx.measureText('Kóta 1 250 mm').width);
  return ['serif', 'monospace'].some((f) => width(`"${family.replace(/"/g, '')}", ${f}`) !== width(f));
}

/** Soubory řezů jedné rodiny (obyčejné, tučné, kurzíva) pro vložení do PDF. */
async function localFontFiles(family: string): Promise<readonly PlatformFont[]> {
  if (!installed(family)) return [];
  const own = (await query()).filter((f) => f.family.toLowerCase() === family.toLowerCase());
  const out = basicCuts(own).map(async ({ font, bold, italic }) => ({
    bold,
    italic,
    data: new Uint8Array(await (await font.blob()).arrayBuffer()),
  }));
  return Promise.all(out);
}

/**
 * Písma nainstalovaná ve Windows přes Local Font Access API (Chrome / Edge; prohlížeč se zeptá na povolení).
 * Bez API nebo bez povolení prázdný seznam.
 */
export async function localFonts(): Promise<readonly string[]> {
  return [...new Set((await query()).map((f) => f.family))].sort((a, b) => a.localeCompare(b, 'cs'));
}
