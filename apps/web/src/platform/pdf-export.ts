// Spuštění exportu do PDF: připraví písma a logo (jdou číst jen ze stránky), pustí vedlejší vlákno a hlásí průběh.
import { infoValue, modelFonts, type Model, type PdfExportPlan } from '@bim-light/core';
import type { PdfFontFile } from '@bim-light/core/pdf';
import osifontUrl from '../assets/fonts/osifont.ttf?url';
import { browserPlatform } from './browser.ts';
import { loadFile, missingPart, PartMissing, reportPart, workerMissing } from './program-part.ts';
import type { PdfFileOut, PdfMessage, PdfRequest, PdfWarm } from './pdf-worker.ts';

export interface PdfRunProgress {
  readonly done: number;
  readonly total: number;
  readonly label: string;
}

export interface PdfRun {
  /** Hotové soubory; po zrušení null. */
  readonly result: Promise<readonly PdfFileOut[] | null>;
  cancel(): void;
}

let osifont: Promise<Uint8Array> | null = null;
const loadOsifont = () =>
  (osifont ??= loadFile(osifontUrl)
    .then((b) => new Uint8Array(b))
    .catch((e: unknown) => {
      osifont = null;
      throw e;
    }));

async function fontFiles(m: Model): Promise<PdfFontFile[]> {
  const out: PdfFontFile[] = [{ family: '', data: await loadOsifont() }];
  for (const family of modelFonts(m))
    for (const f of await browserPlatform.readFont(family)) out.push({ family, ...f });
  return out;
}

/** Delší strana převedeného loga (px): 60 mm při 600 dpi a rezerva. */
const LOGO_PX = 2000;

/** Logo SVG jako PNG pro případ, že ho PDF neumí zapsat vektorově (text, přechody). */
async function logoPng(m: Model): Promise<Map<string, Uint8Array>> {
  const src = infoValue(m, 'officeLogo');
  const out = new Map<string, Uint8Array>();
  if (!src.startsWith('data:image/svg')) return out;
  try {
    const img = new Image();
    img.src = src;
    await img.decode();
    const k = LOGO_PX / Math.max(img.naturalWidth, img.naturalHeight, 1);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * k));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * k));
    canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'));
    if (blob) out.set(src, new Uint8Array(await blob.arrayBuffer()));
  } catch (e) {
    console.warn('[export PDF] logo', e);
  }
  return out;
}

/** Vlákno s načtenými knihovnami. Zůstává po exportu, bez internetu by nové nešlo spustit. */
let spare: Worker | null = null;
const newWorker = () => new Worker(new URL('./pdf-worker.ts', import.meta.url), { type: 'module' });

/** Načte předem, co export potřebuje, aby šel spustit i bez internetu (navrh-situace S1 6). Smí se volat opakovaně. */
export function warmPdfExport() {
  void loadOsifont().catch(() => undefined);
  if (spare) return;
  const w = newWorker();
  spare = w;
  // Nenačtené vlákno (bez internetu) se zahodí, export by v něm jen čekal.
  const drop = () => {
    if (spare === w) spare = null;
    w.terminate();
  };
  w.onerror = drop;
  w.onmessage = drop;
  const warm: PdfWarm = 'warm';
  w.postMessage(warm);
}

export function runPdfExport(m: Model, plan: PdfExportPlan, tell: (p: PdfRunProgress) => void): PdfRun {
  let worker: Worker | null = null;
  const warm = !!spare;
  let done = false;
  let stopped = false;
  let stop: (v: null) => void = () => {};
  const cancelled = new Promise<null>((done) => (stop = done));
  const work = async (): Promise<readonly PdfFileOut[] | null> => {
    const [fonts, images] = await Promise.all([fontFiles(m), logoPng(m)]);
    if (stopped) return null;
    const { title, files, colors, layers } = plan;
    const request: PdfRequest = {
      model: m,
      title,
      files: files.map((f) => ({ name: f.name, sheetIds: f.sheetIds })),
      options: { colors, layers },
      fonts,
      images,
      now: browserPlatform.now(),
    };
    worker = spare ?? newWorker();
    spare = null;
    const out = await finished(worker, request, tell);
    done = true;
    return out;
  };
  return {
    result: Promise.race([work().catch(explain), cancelled]).finally(() => {
      // Vlákno po povedeném exportu zůstane pro příště; po zrušení nebo chybě se připraví nové.
      const keep = warm && done && !spare;
      if (keep) spare = worker;
      else worker?.terminate();
      if (warm && !done) warmPdfExport();
    }),
    cancel: () => {
      stopped = true;
      stop(null);
    },
  };
}

/** Část programu se nestáhla: řekne proč, po vydání nové verze ukáže i společnou lištu. */
const WHY = {
  version: 'vyšla nová verze programu. Načti stránku znovu tlačítkem v liště nahoře.',
  broken: 'část programu se nestáhla. Načti stránku znovu tlačítkem v liště nahoře.',
  offline: 'chybí připojení k internetu, část programu se nestáhla.',
};
async function explain(e: unknown): Promise<never> {
  throw e instanceof PartMissing ? new Error(WHY[await missingPart()], { cause: e }) : e;
}

function finished(w: Worker, r: PdfRequest, tell: (p: PdfRunProgress) => void) {
  return new Promise<readonly PdfFileOut[]>((done, fail) => {
    w.onerror = (e) => fail(workerMissing(e) ? new PartMissing('vlákno exportu') : new Error(e.message));
    w.onmessage = ({ data }: MessageEvent<PdfMessage>) => {
      if (data.kind === 'progress') tell(data);
      else if (data.kind === 'done') done(data.files);
      else if (data.kind === 'no-kernel') void reportPart('odečítání těles');
      else fail(data.missing ? new PartMissing(data.message) : new Error(data.message));
    };
    w.postMessage(r);
  });
}
