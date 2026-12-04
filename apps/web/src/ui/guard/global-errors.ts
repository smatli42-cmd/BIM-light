// Globální zachycení chyb mimo vykreslování (obsluha myši, časovače, sliby) – základ 35d.
// Nenápadná hláška, aplikace běží dál; stejná hláška nejvýš jednou za pár sekund.
import type { Session } from '../../session/session.ts';

const REPEAT_MS = 5000;
/** Neškodná hlášení prohlížeče, která uživateli nic neřeknou. */
const IGNORED = [/ResizeObserver loop/i];

function message(x: unknown): string {
  if (x instanceof Error) return x.message;
  return typeof x === 'string' ? x : 'neznámá chyba';
}

let current: Session | null = null;

/** Hlášky jdou do aktuálního sezení (po otevření projektu je nové); posluchače se přidají jen jednou. */
export function installGlobalErrors(s: Session) {
  if (typeof window === 'undefined') return;
  const first = current === null;
  current = s;
  if (!first) return;
  const last = new Map<string, number>();
  const report = (text: string) => {
    if (IGNORED.some((r) => r.test(text))) return;
    const now = Date.now();
    if (now - (last.get(text) ?? -Infinity) < REPEAT_MS) return;
    last.set(text, now);
    current?.toast(`Nastala chyba (${text}). Aplikace běží dál.`, 'bad');
  };
  window.addEventListener('error', (e) => report(message(e.error ?? e.message)));
  window.addEventListener('unhandledrejection', (e) => report(message(e.reason)));
}
