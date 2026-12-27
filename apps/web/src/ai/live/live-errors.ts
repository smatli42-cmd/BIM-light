// Chyby programu pro AI (nástroj app_state, navrh-most-nazivo část 3, M2): od připojení mostu se zapisuje
// pád části rozhraní (hranice chyb Guard), console.error a nezachycené výjimky a sliby. AI tak po zápisu
// pozná, že program něco nezvládl, i když kresba vypadá dobře. Drží se nejvýš MAX_KEPT nejnovějších; posluchače
// se přidají jednou při prvním připojení, zapisuje se jen během připojení.
import { LIVE_ERRORS_SHOWN, type LiveAppError } from '@bim-light/core';
import { setBoundaryReporter } from '../../ui/guard/Guard.tsx';

const MAX_KEPT = LIVE_ERRORS_SHOWN;
/** Delší zprávy (výpis zásobníku) se zkrátí – AI stačí první řádky. */
const MAX_TEXT = 400;
/** Neškodná hlášení prohlížeče (jako global-errors.ts). */
const IGNORED = [/ResizeObserver loop/i];

const log: LiveAppError[] = [];
let total = 0;
let recording = false;
let installed = false;
/** Guard hlásí sám (zdroj boundary) – jeho console.error se nezapíše podruhé. */
let quiet = false;

function text(x: unknown): string {
  if (x instanceof Error) return x.message;
  if (typeof x === 'string') return x;
  try {
    return JSON.stringify(x) ?? String(x);
  } catch {
    return String(x);
  }
}

/** Zapíše chybu (jen když je most připojený). */
export function recordLiveError(source: LiveAppError['source'], parts: readonly unknown[]) {
  if (!recording) return;
  const message = parts.map(text).join(' ').slice(0, MAX_TEXT);
  if (!message || IGNORED.some((r) => r.test(message))) return;
  total++;
  log.push({ at: new Date().toISOString(), source, message });
  if (log.length > MAX_KEPT) log.splice(0, log.length - MAX_KEPT);
}

/** Pád části rozhraní (hranice chyb): zápis pro AI a výpis do konzole jako dřív. */
export function reportBoundaryError(part: string, error: unknown) {
  recordLiveError('boundary', [`část „${part}“:`, error]);
  quiet = true;
  try {
    console.error(`[část „${part}“]`, error);
  } finally {
    quiet = false;
  }
}

/** Vrátí původní console.error (R1208-6); přebalil-li ho mezitím někdo jiný, nechá ho být. */
let unwrap: () => void = () => undefined;

function wrapConsole() {
  unwrap();
  const before = console.error;
  const ours = (...args: unknown[]) => {
    if (!quiet) recordLiveError('console', args);
    before.apply(console, args);
  };
  console.error = ours;
  unwrap = () => {
    if (console.error === ours) console.error = before;
    unwrap = () => undefined;
  };
}

function install() {
  setBoundaryReporter(reportBoundaryError);
  if (typeof window !== 'undefined') wrapConsole();
  if (installed || typeof window === 'undefined') return;
  installed = true;
  window.addEventListener('error', (e) => recordLiveError('exception', [e.error ?? e.message]));
  window.addEventListener('unhandledrejection', (e) => recordLiveError('exception', [e.reason]));
}

/** Připojení mostu: zápis začne načisto. */
export function startLiveErrors() {
  install();
  log.length = 0;
  total = 0;
  recording = true;
}

/** Odpojení: dál se nezapisuje. */
export function stopLiveErrors() {
  recording = false;
  unwrap();
}

/** Chyby od připojení (nejnovější poslední) a kolik jich bylo celkem. */
export const liveErrors = (): { errors: readonly LiveAppError[]; errorCount: number } => ({
  errors: [...log],
  errorCount: total,
});
