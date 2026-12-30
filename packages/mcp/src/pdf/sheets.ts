// Otevřené listy PDF (navrh-pdf-podklad 5): přečtený a vyčištěný list s oblastmi drží most v paměti pod
// krátkým id. Id = otisk cesty, času změny, velikosti, stránky a voleb čištění – týž soubor dá totéž id,
// změněný soubor nové (PM1 přejímka 5). Drží se nejvýš MAX_SHEETS listů (vypadne nejdéle nepoužitý).
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { isAbsolute, resolve } from 'node:path';
import {
  cleanSheet,
  sheetDims,
  sheetLayout,
  type CleanOptions,
  type RefLayout,
  type RefOutline,
  type RefRegion,
  type RefScaleReport,
  type RefSheet,
} from '@bim-light/core';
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
  regions: readonly RefRegion[];
  /** Oblasti a texty listu mimo oblasti (titul listu). */
  layout: RefLayout;
  /** Kóty a měřítko každé oblasti s pohledem (PM2), spočtené jednou při otevření. */
  dims: readonly RefScaleReport[];
  /** Obrysy oblastí (PM3), spočtené při prvním dotazu; klíč = oblast a hladiny. */
  outlines: Map<string, readonly RefOutline[]>;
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

/** Bajty souboru po kontrole cesty; každá chyba je FileError (most ji vrátí jako error: file). */
function readPdfFile(path: string): { bytes: Uint8Array; mtimeMs: number; size: number } {
  if (!isAbsolute(path)) throw new FileError(`Cesta musí být úplná (např. D:/podklady/vykres.pdf): ${path}`);
  if (!existsSync(path)) throw new FileError(`Soubor neexistuje: ${path}`);
  try {
    const st = statSync(path);
    if (!st.isFile()) throw new Error('není to soubor');
    return { bytes: new Uint8Array(readFileSync(path)), mtimeMs: st.mtimeMs, size: st.size };
  } catch (e) {
    throw new FileError(`Soubor nejde přečíst: ${path} (${e instanceof Error ? e.message : String(e)})`);
  }
}

/** Důvod odmítnutí česky; neznámou chybu pdf.js nechá, jak je. */
function reasonOf(size: number, e: unknown): string {
  if (!size) return 'je prázdný.';
  const { name = '', message = String(e) } = e instanceof Error ? e : {};
  if (name === 'PasswordException') return 'je zamčený heslem. Ulož ho bez hesla a otevři znovu.';
  if (name === 'InvalidPDFException')
    return 'není to PDF, nebo je poškozené. Ulož ho z původního programu znovu.';
  return message;
}

export class Sheets {
  private readonly open = new Map<string, OpenSheet>();

  /** List podle id; použití ho posune na konec pořadí (vypadává nejdéle nepoužitý). */
  get(id: string): OpenSheet | undefined {
    const s = this.open.get(id);
    if (s) {
      this.open.delete(id);
      this.open.set(id, s);
    }
    return s;
  }

  /** Otevře (nebo vrátí z paměti) stránku PDF jako vyčištěný list. */
  async load(path: string, page: number, opt: CleanOptions): Promise<OpenSheet> {
    if (!Number.isInteger(page) || page < 1) throw new FileError(`page musí být celé číslo od 1, ne ${page}`);
    const file = readPdfFile(path);
    const id = sheetId(path, file.mtimeMs, file.size, page, opt);
    const known = this.get(id);
    if (known) return known;
    const doc = await openPdf(file.bytes).catch((e: unknown) => {
      throw new FileError(`Soubor nejde přečíst jako PDF: ${reasonOf(file.size, e)}`);
    });
    try {
      const entry = await this.read(id, path, page, doc, opt);
      this.keep(entry);
      return entry;
    } catch (e) {
      void doc.loadingTask.destroy();
      throw e;
    }
  }

  private async read(id: string, path: string, page: number, doc: PdfDoc, opt: CleanOptions) {
    if (page > doc.numPages) throw new FileError(`PDF má ${doc.numPages} stran, page ${page} neexistuje`);
    const sheet = cleanSheet(await readPage(doc, page, await readLayers(doc)), opt);
    const meta = (await doc.getMetadata().catch(() => null))?.info as
      { Producer?: string; Creator?: string } | undefined;
    const producer = meta?.Producer ?? meta?.Creator ?? null;
    const layout = sheetLayout(sheet);
    const dims = sheetDims(sheet, layout);
    return {
      id,
      path,
      page,
      pages: doc.numPages,
      producer,
      doc,
      sheet,
      regions: layout.regions,
      layout,
      dims,
      outlines: new Map(),
    };
  }

  private keep(entry: OpenSheet): void {
    this.open.set(entry.id, entry);
    while (this.open.size > MAX_SHEETS) {
      const [oldest] = this.open.values();
      if (!oldest) break;
      this.open.delete(oldest.id);
      void oldest.doc.loadingTask.destroy();
    }
  }
}
