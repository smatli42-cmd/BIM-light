// Okno Vzhled výkazu: který výkaz upravuje. Stav obrazovky, ne data projektu.
import type { Id } from '@bim-light/core';
import type { Session } from './session.ts';

const opened = new WeakMap<Session, Id>();

/** Otevře okno, nebo v otevřeném přepne na jiný výkaz. */
export function openTableLook(s: Session, scheduleId: Id) {
  opened.set(s, scheduleId);
  s.changed();
}

export function closeTableLook(s: Session) {
  opened.delete(s);
  s.changed();
}

/** Výkaz, jehož vzhled okno upravuje; undefined = okno zavřené, nebo výkaz už není. */
export const tableLookOf = (s: Session): Id | undefined => {
  const id = opened.get(s);
  return id && s.model.schedules[id] ? id : undefined;
};
