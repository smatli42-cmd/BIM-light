// Zpět uprostřed kreslení (standard ručního kreslení 2.12, návrhy 12-30 B4): dokud je na ploše rozkreslený tvar,
// Ctrl+Z smaže rozepsané číslo, jinak ubere poslední bod, a projekt se nemění. Teprve bez rozkresleného tvaru
// vrací kroky projektu. Kreslí-li se na jiné ploše než v půdorysu (řez, výkres, Editor 2D), přihlásí se plocha
// stiskem myši (touchStroke), takže klávesa i tlačítko v liště platí tam, kde se kreslí.
import type { HistoryMark } from '@bim-light/core';
import type { KeyInfo } from '../interaction/types.ts';
import type { Session } from './session.ts';
import { clearTyped } from './ui-state.ts';

/** Nástroj nebo motor kreslení, ze kterého jde ubírat body. Bez `drawing` jde Zpět rovnou do projektu. */
export interface Stroke {
  /** Je na ploše rozkreslený tvar, který ještě není v projektu? */
  drawing?(): boolean;
  /** Vlastní krok zpět (řetěz stěn maže svou poslední stěnu); true = vyřízeno. */
  history?(dir: 'undo' | 'redo'): boolean;
  key(k: KeyInfo): boolean;
  escape?(): boolean;
}

interface Touched {
  readonly owner: object;
  readonly get: () => Stroke | null;
  readonly floor: HistoryMark | null;
  /** Plocha, kde se klikalo předtím; platí, když na téhle nic rozkresleného není. */
  readonly before?: Touched | undefined;
}

const touched = new WeakMap<Session, Touched>();

/** Na ploše se kliklo; `floor` = hranice Zpět v tu chvíli (dialog otevřený později kreslení za sebou nemění). */
export function touchStroke(s: Session, owner: object, get: () => Stroke | null, floor: HistoryMark | null) {
  const last = touched.get(s);
  const before = last?.owner === owner ? last.before : last && { ...last, before: undefined };
  touched.set(s, { owner, get, floor, before });
}

/** Plocha zmizela (zavřené okno): její rozkreslený tvar už Zpět neubírá. */
export function dropStroke(s: Session, owner: object) {
  const t = touched.get(s);
  if (!t) return;
  const left = t.owner === owner ? t.before : t.before?.owner === owner ? { ...t, before: undefined } : t;
  if (left) touched.set(s, left);
  else touched.delete(s);
}

const strokeOf = (s: Session, floor: HistoryMark | null): Stroke | null => {
  const t = touched.get(s);
  if (!t) return s.tool;
  if (t.floor !== floor) return null;
  const now = t.get();
  if (now?.drawing?.()) return now;
  // Klik do okna, kde se nekreslí, rozkreslený tvar jinde nezahodí: Zpět dál ubírá z něj.
  const { before } = t;
  const kept = [before?.floor === floor ? before.get() : null, s.tool].find((x) => x?.drawing?.());
  return kept ?? now;
};

const typing = (s: Session, t: Stroke) => !!t.drawing && (s.typed.len !== '' || s.typed.ang !== '');

/** Má Zpět co ubrat z rozkresleného tvaru? (tlačítko v liště) */
export function canUndoStroke(s: Session, floor: HistoryMark | null): boolean {
  const t = strokeOf(s, floor);
  return !!t && (typing(s, t) || !!t.drawing?.());
}

const BACKSPACE: KeyInfo = { key: 'Backspace', shift: false, ctrl: false, alt: false };

/** Smaže rozepsané číslo přes nástroj, ať se náhled hned srovná podle myši. */
function clearNumber(s: Session, t: Stroke) {
  for (const field of ['ang', 'len'] as const) {
    s.typed.field = field;
    for (let n = s.typed[field].length; n > 0; n--) t.key(BACKSPACE);
  }
  clearTyped(s.typed);
}

/** Krok zpět / znovu v rozkresleném tvaru; true = vyřízeno, projekt se nemění. */
export function strokeStep(s: Session, t: Stroke, dir: 'undo' | 'redo'): boolean {
  const number = typing(s, t);
  if (number && dir === 'undo') return (clearNumber(s, t), true);
  if (t.history?.(dir)) return true;
  if (!t.drawing?.()) return number;
  // Znovu v rozkresleném tvaru nedělá nic, jinak by se kreslení s krokem projektu ztratilo.
  if (dir === 'undo' && !t.key(BACKSPACE)) t.escape?.();
  return true;
}

/** Krok na ploše, kde se kreslí naposledy. */
export function undoInStroke(s: Session, floor: HistoryMark | null, dir: 'undo' | 'redo'): boolean {
  const t = strokeOf(s, floor);
  return !!t && strokeStep(s, t, dir);
}
