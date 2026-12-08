// Zámek ručních úprav modelu (navrh-most-nazivo RC 2, vzor Revit: externí transakce blokuje úpravy): dokud AI
// přes most upravuje projekt v dávce, příkazy z rozhraní (s.run), Zpět / Znovu a odchod z projektu se odmítnou
// s hláškou; pohled (posun, zoom, podlaží, 2D / 3D) jde dál. Zápisy AI jdou mimo s.run, zámek je neblokuje.
import type { ExecuteResult } from '@bim-light/core';
import type { Session } from './session.ts';

const locks = new WeakMap<Session, string>();

/** Zamkne (důvod = hláška pro uživatele) nebo odemkne ruční úpravy. */
export function setEditLock(s: Session, reason: string | null) {
  if (reason) locks.set(s, reason);
  else locks.delete(s);
  s.changed();
}

/** Důvod zámku, nebo null (ruční úpravy jdou). */
export const editLock = (s: Session): string | null => locks.get(s) ?? null;

/** Odmítnutí příkazu z rozhraní během zámku (stejný tvar jako chyba příkazu – ukáže se hláškou). */
export function editLocked(s: Session): ExecuteResult | null {
  const reason = locks.get(s);
  return reason ? { ok: false, error: { code: 'invalid', message: reason } } : null;
}

/** Zámek z místa mimo s.run (Zpět, odchod z projektu, Potvrdit okna AI): hláška a true = zastavit. */
export function blockedByLock(s: Session): boolean {
  const reason = locks.get(s);
  if (reason) s.toast(reason, 'bad');
  return !!reason;
}
