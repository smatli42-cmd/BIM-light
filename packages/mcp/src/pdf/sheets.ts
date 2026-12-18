// Otevřené listy PDF (navrh-pdf-podklad 5): přečtený a vyčištěný list s oblastmi drží most v paměti pod
// krátkým id. Id = otisk cesty, času změny, velikosti, stránky a voleb čištění – týž soubor dá totéž id,
// změněný soubor nové (PM1 přejímka 5). Drží se nejvýš MAX_SHEETS listů (nejstarší vypadne).
import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { isAbsolute, resolve } from 'node:path';
import { cleanSheet, findRegions, type CleanOptions, type RefRegion, type RefSheet } from '@bim-light/core';
import { FileError } from '../files.ts';
import { openPdf, readLayers, readPage, type PdfDoc } from './read.ts';

export const MAX_SHEETS = 8;

export interface OpenSheet {
  id: string;
  path: string;
  page: number;
  pages: number;
  producer: string | null;
  doc: PdfDoc;
  sheet: RefSheet;
  regions: RefRegion[];
}

/** Id listu z otisku souboru a voleb (sha1, prvních 10 znaků). */
export function sheetId(
  path: string,
  mtimeMs: number,
  size: number,
  page: number,
  opt: CleanOptions,
): string {
  const key = JSON.stringify([resolve(path).toLowerCase(), Math.round(mtimeMs), size, page, opt]);
  return 'pdf-' + createHash('sha1').update(key).digest('hex').slice(0, 10);
}

export class Sheets {
  private readonly open = new Map<string, OpenSheet>();

  get(id: string): OpenSheet | undefined {
    return this.open.get(id);
  }

  /** Otevře (nebo vrátí z paměti) stránku PDF jako vyčištěný list. */
  async load(path: string, page: number, opt: CleanOptions): Promise<OpenSheet> {
    if (!isAbsolute(path))
      throw new FileError(`Cesta musí být úplná (např. D:/podklady/vykres.pdf): ${path}`);
    let st;
    try {
      st = statSync(path);
    } catch {
      throw new FileError(`Soubor neexistuje: ${path}`);
    }
    const id = sheetId(path, st.mtimeMs, st.size, page, opt);
    const known = this.open.get(id);
    if (known) return known;
    const doc = await openPdf(new Uint8Array(readFileSync(path))).catch((e: unknown) => {
      throw new FileError(`Soubor nejde přečíst jako PDF: ${e instanceof Error ? e.message : String(e)}`);
    });
    if (page < 1 || page > doc.numPages)
      throw new FileError(`PDF má ${doc.numPages} stran, page ${page} neexistuje`);
    const sheet = cleanSheet(await readPage(doc, page, await readLayers(doc)), opt);
    const meta = (await doc.getMetadata().catch(() => null))?.info as
      { Producer?: string; Creator?: string } | undefined;
    const entry: OpenSheet = {
      id,
      path,
      page,
      pages: doc.numPages,
      producer: meta?.Producer ?? meta?.Creator ?? null,
      doc,
      sheet,
      regions: findRegions(sheet),
    };
    this.keep(entry);
    return entry;
  }

  private keep(entry: OpenSheet): void {
    this.open.set(entry.id, entry);
    while (this.open.size > MAX_SHEETS) {
      const [oldest] = this.open.values();
      if (!oldest) break;
      this.open.delete(oldest.id);
      if (![...this.open.values()].some((s) => s.doc === oldest.doc)) void oldest.doc.loadingTask.destroy();
    }
  }
}
