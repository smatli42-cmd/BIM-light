// Bezpečný start (základ 35b): adresa ?bezpecne, nebo samo, když předchozí start dvakrát po sobě nedoběhl.
// Značka „start běží“ je počet rozběhnutých startů; smaže se až po prvním vykreslení aplikace.
import { browserStore, setStoredSafeMode, type KeyValueStore } from './stored.ts';

export const BOOT_KEY = 'bim-light.start';
export const SAFE_PARAM = 'bezpecne';
/** Kolik nedokončených startů po sobě zapne bezpečný režim. */
export const FAILED_STARTS = 2;

export type SafeReason = 'adresa' | 'pady';

let reason: SafeReason | null = null;

function pendingStarts(store: KeyValueStore | undefined): number {
  try {
    const n = Number(store?.getItem(BOOT_KEY));
    return Number.isInteger(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}

/** Záložka na pozadí: snímek nevykreslí, dokud ji uživatel neotevře. */
const inBackground = () => typeof document !== 'undefined' && document.visibilityState === 'hidden';

/**
 * Začátek startu: zvýší značku a rozhodne o bezpečném režimu. Vrací důvod, nebo null. Start na pozadí značku
 * nezvyšuje – záložky obnovené najednou by se sečetly jako pády (fronta 02-10).
 */
export function beginStart(
  search: string,
  store = browserStore(),
  hidden = inBackground(),
): SafeReason | null {
  const n = pendingStarts(store);
  try {
    if (!hidden) store?.setItem(BOOT_KEY, String(n + 1));
  } catch {
    // Bez úložiště se nedokončené starty nepočítají; ?bezpecne funguje dál.
  }
  const fromUrl = new URLSearchParams(search).has(SAFE_PARAM);
  reason = fromUrl ? 'adresa' : n >= FAILED_STARTS ? 'pady' : null;
  setStoredSafeMode(reason !== null);
  if (reason)
    console.warn(`[bezpečný start] ${reason === 'adresa' ? '?bezpecne' : `${n} nedokončené starty`}`);
  return reason;
}

/** Aplikace se vykreslila: značka „start běží“ se smaže. */
export function startFinished(store = browserStore()) {
  try {
    store?.removeItem(BOOT_KEY);
  } catch {
    // Nic; příští start jen napočítá o jeden víc.
  }
}

/** Důvod bezpečného režimu tohoto startu (null = běžný start). */
export function safeReason(): SafeReason | null {
  return reason;
}

/** Ukončí bezpečný režim (po Obnovit výchozí rozhraní); z adresy zmizí ?bezpecne. */
export function leaveSafeMode() {
  reason = null;
  setStoredSafeMode(false);
  if (typeof history === 'undefined') return;
  const url = new URL(location.href);
  url.searchParams.delete(SAFE_PARAM);
  history.replaceState(history.state, '', url.toString());
}
