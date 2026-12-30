// Export výkresů do PDF z rozhraní: co je vybrané, volby (pamatují se), běh s průběhem a výsledek. Plán dělá stejný
// dotaz jako pro AI (sheet.exportPdf). Stav je u sezení, takže export běží dál i po zavření okna.
import {
  orderedSheets,
  overflowNotes,
  PDF_DEFAULTS,
  sheetLabel,
  type Id,
  type PdfColors,
  type PdfExportPlan,
  type PdfFiles,
} from '@bim-light/core';
import { browserPlatform } from '../platform/browser.ts';
import { runPdfExport, type PdfRun, type PdfRunProgress } from '../platform/pdf-export.ts';
import type { PdfFileOut } from '../platform/pdf-worker.ts';
import { plainObject, readStored, writeStored, type StoredSpec } from '../platform/stored.ts';
import type { Session } from './session.ts';

export interface PdfChoices {
  readonly files: PdfFiles;
  readonly colors: PdfColors;
  readonly layers: boolean;
}

const STORED: StoredSpec<PdfChoices> = {
  key: 'bim-light.pdf-export',
  version: 1,
  fallback: () => ({ ...PDF_DEFAULTS }),
  parse: (data) => {
    const o = plainObject(data);
    if (!o) return undefined;
    return {
      files: o['files'] === 'each' ? 'each' : 'one',
      colors: o['colors'] === 'mono' ? 'mono' : 'color',
      layers: o['layers'] !== false,
    };
  },
};

export interface PdfOutcome {
  readonly ok: boolean;
  readonly text: string;
  readonly notes: readonly string[];
}

interface PdfState {
  open: boolean;
  /** Vybrané výkresy; null = všechny (i ty, které teprve přibudou). */
  picked: ReadonlySet<Id> | null;
  choices: PdfChoices;
  run: PdfRun | null;
  progress: PdfRunProgress | null;
  outcome: PdfOutcome | null;
}

const states = new WeakMap<Session, PdfState>();

export function pdfState(s: Session): PdfState {
  let st = states.get(s);
  if (!st) {
    st = { open: false, picked: null, choices: readStored(STORED), run: null, progress: null, outcome: null };
    states.set(s, st);
  }
  return st;
}

/** Vybrané výkresy v pořadí Organizátoru. */
export const pickedSheets = (s: Session): Id[] => {
  const { picked } = pdfState(s);
  return orderedSheets(s.model)
    .map((x) => x.id)
    .filter((id) => !picked || picked.has(id));
};

/** Otevře okno exportu; z výkresu jen s ním, odjinud se všemi. */
export function openPdfExport(s: Session, sheetIds?: readonly Id[]) {
  const st = pdfState(s);
  st.open = true;
  st.picked = sheetIds ? new Set(sheetIds) : null;
  if (!st.run) st.outcome = null;
  s.changed();
}

export function closePdfExport(s: Session) {
  pdfState(s).open = false;
  s.changed();
}

export function pickSheets(s: Session, ids: readonly Id[], on: boolean) {
  const next = new Set(pickedSheets(s));
  for (const id of ids)
    if (on) next.add(id);
    else next.delete(id);
  const all = orderedSheets(s.model).every((x) => next.has(x.id));
  pdfState(s).picked = all ? null : next;
  s.changed();
}

export function setPdfChoice(s: Session, patch: Partial<PdfChoices>) {
  const st = pdfState(s);
  st.choices = { ...st.choices, ...patch };
  writeStored(STORED, st.choices);
  s.changed();
}

/** „850 kB“, „1,7 MB“ */
export const sizeText = (bytes: number): string =>
  bytes < 1e6
    ? `${Math.max(1, Math.round(bytes / 1000))} kB`
    : `${(bytes / 1e6).toLocaleString('cs-CZ', { maximumFractionDigits: 1 })} MB`;

function doneText(files: readonly PdfFileOut[]): string {
  const size = sizeText(files.reduce((n, f) => n + f.bytes.length, 0));
  const [first] = files;
  return files.length === 1 && first
    ? `Uloženo: ${first.name} (${size})`
    : `Uloženo ${files.length} PDF (${size})`;
}

/** Kolik stažení po sobě prohlížeč dovolí: jedenácté během chvilky Chrome tiše zahodí. */
const BURST = 10;
const BURST_PAUSE = 1500;
const wait = (ms: number) => new Promise<void>((done) => void setTimeout(done, ms));

/** Uloží hotové soubory přes Platform; po každé desítce počká, aby prohlížeč žádný nezahodil. */
export async function savePdf(files: readonly PdfFileOut[], pause = wait) {
  for (const [i, f] of files.entries()) {
    if (i && i % BURST === 0) await pause(BURST_PAUSE);
    await browserPlatform.writeBytes(f.name, f.bytes);
  }
}

function finish(s: Session, outcome: PdfOutcome | null) {
  const st = pdfState(s);
  st.run = null;
  st.progress = null;
  st.outcome = outcome;
  // Zavřené okno: výsledek řekne hláška.
  if (outcome && !st.open) s.toast(outcome.text, outcome.ok && !outcome.notes.length ? 'ok' : 'bad');
  s.changed();
}

/** Kresby mimo rámeček nebo pod razítkem: vytisknou se neúplné, export na ně upozorní. */
const overflowOf = (s: Session): string[] =>
  pickedSheets(s).flatMap((id) => {
    const sh = s.model.sheets[id];
    return sh ? overflowNotes(s.model, id).map((t) => `${sheetLabel(s.model, sh)}: ${t}`) : [];
  });

export async function startPdfExport(s: Session): Promise<void> {
  const st = pdfState(s);
  if (st.run) return;
  const r = s.editor.query('sheet.exportPdf', { sheetIds: pickedSheets(s), ...st.choices });
  if (!r.ok) return finish(s, { ok: false, text: r.error.message, notes: [] });
  st.outcome = null;
  const over = overflowOf(s);
  st.run = runPdfExport(s.model, r.data as PdfExportPlan, (p) => {
    st.progress = p;
    s.changed();
  });
  s.changed();
  try {
    const files = await st.run.result;
    if (!files) return finish(s, null);
    await savePdf(files);
    finish(s, { ok: true, text: doneText(files), notes: [...files.flatMap((f) => f.notes), ...over] });
  } catch (e) {
    const why = e instanceof Error ? e.message : String(e);
    finish(s, { ok: false, text: `Export PDF se nepovedl: ${why}`, notes: [] });
  }
}

export const cancelPdfExport = (s: Session) => pdfState(s).run?.cancel();
