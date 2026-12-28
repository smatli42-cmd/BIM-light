// Stav lišty „Soubor změnil někdo jiný“ (docs/STAV-ukladani.md 38): poslední zjištěná změna, a jestli ji uživatel
// zavřel. Platí jen pro soubor, ke kterému se zjistila; po uložení nebo načtení tím zmizí sama.
import type { FileRef, FileSeen, ForeignChange } from '@bim-light/core';
import { ownModel, projectState } from './project.ts';
import type { Session } from './session.ts';

interface Watched {
  readonly ref: FileRef;
  seen?: FileSeen;
  change?: ForeignChange | null;
  /** Otisk změny, u které uživatel lištu zavřel. */
  closed?: string;
}

const states = new WeakMap<Session, Watched>();

/** Stav ke stávajícímu souboru projektu; bez souboru undefined. */
export function watchedFile(s: Session): Watched | undefined {
  const { ref } = projectState(s);
  if (!ref) return undefined;
  let w = states.get(s);
  if (w?.ref !== ref) states.set(s, (w = { ref }));
  return w;
}

/** Soubor se liší od otevřené verze (i po zavření lišty); v lekci je otevřený cvičný projekt, ne soubor. */
export const foreignChange = (s: Session): ForeignChange | null =>
  (ownModel(s) && watchedFile(s)?.change) || null;

/** Co má ukazovat lišta. */
export function shownChange(s: Session): ForeignChange | null {
  const c = foreignChange(s);
  return c && watchedFile(s)?.closed !== c.stamp ? c : null;
}

export function closeChange(s: Session) {
  const w = watchedFile(s);
  if (w?.change) w.closed = w.change.stamp;
  s.changed();
}
