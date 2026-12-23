// Cesta zpět, když karta typu otevře typ jiného druhu (vikýř → typ stěny): okno si pamatuje, odkud se přišlo, a hlava
// ukáže „Zpět na VK1“. Platí, dokud je otevřený typ, na který karta vedla.
import type { Id } from '@bim-light/core';
import type { Session } from '../../../session/session.ts';

interface Trip {
  readonly from: Id;
  readonly to: Id;
}
const trips = new WeakMap<Session, Trip>();

/** Otevře typ `to` a zapamatuje návrat na `from`. */
export function visitType(s: Session, from: Id, to: Id): void {
  trips.set(s, { from, to });
  s.typeEditor = to;
  s.changed();
}

/** Typ, na který se jde vrátit, nebo null. */
export function returnOf(s: Session): Id | null {
  const t = trips.get(s);
  return t && t.to === s.typeEditor ? t.from : null;
}

export function goBack(s: Session): void {
  const from = returnOf(s);
  if (from === null) return;
  trips.delete(s);
  s.typeEditor = from;
  s.changed();
}
