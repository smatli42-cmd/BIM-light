// Okno Přečíslovat místnosti (návrhy 30. 12., A15): pro které podlaží je otevřené.
import type { Id } from '@bim-light/core';
import type { Session } from './session.ts';

const open = new WeakMap<Session, Id>();

/** Podlaží otevřeného okna; null = zavřené (i když podlaží mezitím zmizelo). */
export function renumberedStorey(s: Session): Id | null {
  const id = open.get(s);
  return id && s.model.storeys[id] ? id : null;
}

export function openRoomNumbers(s: Session, storeyId: Id) {
  open.set(s, storeyId);
  s.changed();
}

export function closeRoomNumbers(s: Session) {
  open.delete(s);
  s.changed();
}
