// Vedlejší vlákno exportu do PDF: okno se nezasekne a export jde zrušit ukončením vlákna. Dostane celý model,
// 3D kresby si dopočítá samo; knihovna pro PDF se stahuje až tady.
import type { Model } from '@bim-light/core';
import type { PdfFontFile, PdfOptions } from '@bim-light/core/pdf';
import { loadPart, PartMissing } from './program-part.ts';
import { loadSolidKernel } from './solid-kernel.ts';

export interface PdfRequest {
  readonly model: Model;
  readonly title: string;
  readonly files: readonly { readonly name: string; readonly sheetIds: readonly string[] }[];
  readonly options: PdfOptions;
  readonly fonts: readonly PdfFontFile[];
  readonly images: ReadonlyMap<string, Uint8Array>;
  readonly now: Date;
}

/** Jen si načti knihovny: export pak jde i bez internetu. */
export type PdfWarm = 'warm';

/** Jeden hotový soubor. */
export interface PdfFileOut {
  readonly name: string;
  readonly bytes: Uint8Array;
  readonly pages: number;
  readonly layers: readonly string[];
  readonly notes: readonly string[];
}

export type PdfMessage =
  | { readonly kind: 'progress'; readonly done: number; readonly total: number; readonly label: string }
  | { readonly kind: 'done'; readonly files: readonly PdfFileOut[] }
  /** Knihovna odečítání se nestáhla; export pokračuje. */
  | { readonly kind: 'no-kernel' }
  /** `missing` = část programu se nestáhla. */
  | { readonly kind: 'error'; readonly message: string; readonly missing?: boolean };

/** Sestaví soubory jeden po druhém a hlásí průběh přes všechny. */
async function buildPdfFiles(r: PdfRequest, tell: (m: PdfMessage) => void): Promise<PdfFileOut[]> {
  const { exportPdf } = await loadPart(() => import('@bim-light/core/pdf'));
  const total = r.files.reduce((n, f) => n + f.sheetIds.length, 0);
  const out: PdfFileOut[] = [];
  let before = 0;
  for (const f of r.files) {
    const file = { title: r.title, sheetIds: f.sheetIds, options: r.options };
    const progress = (p: { done: number; label: string }) =>
      tell({ kind: 'progress', done: before + p.done, total, label: p.label });
    const made = await exportPdf(r.model, file, { fonts: r.fonts, images: r.images, now: r.now, progress });
    out.push({ name: f.name, ...made });
    before += f.sheetIds.length;
  }
  return out;
}

/** Vlákno bez typů prohlížečového okna. */
const port = self as unknown as {
  onmessage: ((e: MessageEvent<PdfRequest | PdfWarm>) => void) | null;
  postMessage(m: PdfMessage, move?: Transferable[]): void;
};

port.onmessage = async ({ data }) => {
  if (data === 'warm') {
    await Promise.all([import('@bim-light/core/pdf'), loadSolidKernel()]).catch((e: unknown) =>
      port.postMessage({ kind: 'error', message: String(e) }),
    );
    return;
  }
  try {
    // Bez knihovny se díly „odečíst“ nakreslí bez výřezů – stejně jako na obrazovce.
    await loadSolidKernel().catch((e: unknown) => {
      console.error('[odečítání těles]', e);
      if (e instanceof PartMissing) port.postMessage({ kind: 'no-kernel' });
    });
    const files = await buildPdfFiles(data, (m) => port.postMessage(m));
    port.postMessage(
      { kind: 'done', files },
      files.map((f) => f.bytes.buffer as ArrayBuffer),
    );
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    port.postMessage({ kind: 'error', message, missing: e instanceof PartMissing });
  }
};
