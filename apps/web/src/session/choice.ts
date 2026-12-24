// Otázka s více odpověďmi (ochrana práce, revize 2026-12-24 body 1–3): první odpověď je bezpečná a výchozí
// (Enter), Esc, křížek i výměna projektu = nic neudělat (null). Okno kreslí ui/ChoiceDialog.tsx.
import type { Session } from './session.ts';

export interface Choice<T extends string = string> {
  readonly title: string;
  readonly text: string;
  /** Odpovědi: první je výchozí, `danger` = něco přepíše. */
  readonly options: readonly { readonly id: T; readonly label: string; readonly danger?: boolean }[];
}

const open = new WeakMap<Session, { choice: Choice; resolve: (id: string | null) => void }>();

export const openChoice = (s: Session): Choice | null => open.get(s)?.choice ?? null;

/** Zeptá se; nová otázka předchozí zruší. */
export function askChoice<T extends string>(s: Session, choice: Choice<T>): Promise<T | null> {
  answerChoice(s, null);
  return new Promise((resolve) => {
    open.set(s, { choice, resolve: (id) => resolve(id as T | null) });
    s.changed();
  });
}

export function answerChoice(s: Session, id: string | null) {
  const q = open.get(s);
  if (!q) return;
  open.delete(s);
  q.resolve(id);
  s.changed();
}
