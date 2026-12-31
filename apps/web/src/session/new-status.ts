// Stav nových prvků podle pohledu (návrhy 12-30 B3): ve fázi „stávající stav“ se kreslí stávající, jinak nové.
// Ruční volba (Stávající, Bourání, Nový) platí do přepnutí pohledu. Nástroje dál čtou `s.options.newStatus`,
// který vrací platný stav; zápis do něj je ruční volba.
import { newStatusIn, phaseFilterOf, PHASE_ALL, type Id, type Status, type View } from '@bim-light/core';
import { activeSectionId, shownView } from './section-windows.ts';
import type { Session } from './session.ts';

/** Volba v panelu: stav, nebo „podle pohledu“. */
export type NewStatusChoice = Status | 'view';

interface Picked {
  readonly status: Status;
  readonly viewId: Id;
}
const picked = new WeakMap<Session, Picked>();

/** Pohled, ve kterém se kreslí: okno řezu, jinak půdorys. */
export const drawnView = (s: Session) => s.model.sections[activeSectionId(s) ?? ''] ?? shownView(s);

const manual = (s: Session): Status | null => {
  const p = picked.get(s);
  return p && p.viewId === drawnView(s).id ? p.status : null;
};

export const newStatusChoice = (s: Session): NewStatusChoice => manual(s) ?? 'view';

export function pickNewStatus(s: Session, v: NewStatusChoice) {
  if (v === 'view') picked.delete(s);
  else picked.set(s, { status: v, viewId: drawnView(s).id });
  s.changed();
}

/** Napojí volbu `newStatus` na pohled; po přepnutí pohledu ruční volba zanikne. */
export function newStatusByView(s: Session) {
  Object.defineProperty(s.options, 'newStatus', {
    enumerable: true,
    configurable: true,
    get: (): Status => manual(s) ?? newStatusIn(s.model, drawnView(s)),
    set: (status: Status) => void picked.set(s, { status, viewId: drawnView(s).id }),
  });
  s.changes.subscribe((kind) => {
    if (kind === 'state' && picked.has(s) && !manual(s)) picked.delete(s);
  });
}

/** Fáze půdorysu pro nový řez: bourací půdorys má i bourací řez. Bez fáze žádná. */
export function phaseForSection(s: Session, view: View = s.view): { phaseFilterId?: Id } {
  const phase = phaseFilterOf(s.model.display, view);
  if (phase) return { phaseFilterId: phase };
  return view.phaseFilterId === PHASE_ALL ? { phaseFilterId: PHASE_ALL } : {};
}
