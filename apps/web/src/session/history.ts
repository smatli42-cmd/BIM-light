// Zpět / Znovu sezení – jediná cesta z rozhraní (revize 60-2). Tlačítka v liště, klávesy výkresu, okno řezu
// i dialogy volají `s.undo()` / `s.redo()`; přímé `editor.undo()` z rozhraní hlídá ESLint. Pravidla jsou tady:
// – hranice (revize 04-1, 62-1): režim Upravit skupinu a dialogy (Editor okna, Priority spojování) si při
//   otevření zapamatují značku v historii; Zpět se na ní zastaví a Znovu nevrátí krok vrácený před ní;
// – rozdělaný nástroj (revize 50-2, 50-3; návrhy 12-30 B4): rozkreslený tvar ubere poslední bod (stroke.ts),
//   jinak se po změně modelu dozví, že se model změnil mimo něj, a rozdělanou operaci ukončí.
// Cvičná lekce má vlastní historii (při startu se historie projektu odloží a po lekci vrátí), takže Zpět
// během lekce na kroky projektu nedosáhne.
import type { HistoryMark } from '@bim-light/core';
import { NEEDS_SELECTION } from '../interaction/tools/index.ts';
import { blockedByLock } from './edit-lock.ts';
import type { Session } from './session.ts';
import { undoInStroke } from './stroke.ts';

interface Scope {
  readonly key: string;
  readonly mark: HistoryMark;
  /** Platí hranice ještě? (dialog je otevřený, režim úprav běží) */
  readonly active: () => boolean;
}

interface HistoryUi {
  scopes: Scope[];
  readonly watchers: Set<() => void>;
}

const states = new WeakMap<Session, HistoryUi>();

function ui(s: Session): HistoryUi {
  let u = states.get(s);
  if (!u) states.set(s, (u = { scopes: [], watchers: new Set() }));
  u.scopes = u.scopes.filter((x) => x.active());
  return u;
}

/**
 * Otevře hranici Zpět a vrátí značku místa v historii. `active` říká, jestli hranice ještě platí (zavřením
 * dialogu nebo koncem režimu zanikne sama). Běžící hranice téhož klíče zůstává – platí první otevření.
 */
export function openUndoScope(s: Session, key: string, active: () => boolean): HistoryMark {
  const u = ui(s);
  const running = u.scopes.find((x) => x.key === key);
  if (running) return running.mark;
  const mark = s.editor.mark();
  u.scopes.push({ key, mark, active });
  return mark;
}

/** Nejvnitřnější platná hranice (naposledy otevřená), nebo null. */
export function undoFloor(s: Session): HistoryMark | null {
  return ui(s).scopes.at(-1)?.mark ?? null;
}

export const canUndo = (s: Session): boolean => s.editor.canUndoFrom(undoFloor(s));
export const canRedo = (s: Session): boolean => s.editor.canRedoFrom(undoFloor(s));

/**
 * Ohlásí se, když se model změnil krokem Zpět / Znovu: režimy, které si mezi kliky drží id prvku mimo
 * nástroj (spojování, kliky ve 3D, okno řezu), tu zruší rozdělanou operaci. Vrací odhlášení.
 */
export function onHistoryStep(s: Session, fn: () => void): () => void {
  const u = ui(s);
  u.watchers.add(fn);
  return () => u.watchers.delete(fn);
}

/**
 * Model nebo historie se změnily mimo nástroj (Zpět / Znovu, konec úprav skupiny): rozdělaná operace
 * končí, nabídky u prvků se zavřou.
 */
export function historyChanged(s: Session) {
  s.menu = null;
  s.pet = null;
  s.valueEdit = null;
  if (s.tool.modelChanged) s.tool.modelChanged();
  else restartTool(s);
  for (const fn of ui(s).watchers) fn();
  s.changed();
}

/**
 * Nástroj se vytvoří znovu: zůstává zvolený, jen bez rozdělaného stavu. Příkaz nad výběrem, kterému výběr
 * zmizel, končí návratem k Výběru. Po kroku historie i po přechodu na jiné podlaží (rozkreslená stěna by se
 * jinak dokreslila tam).
 */
export function restartTool(s: Session) {
  const id = s.tool.id;
  s.setTool(NEEDS_SELECTION.includes(id) && s.selection.empty ? 'select' : id);
}

/** Víc příkazů jedné akce rozhraní jako jeden krok Zpět; jediný příkaz si nechá svůj název. */
export function oneStep(s: Session, label: string, run: () => void) {
  const mark = s.editor.mark();
  run();
  if (s.editor.mark().seq - mark.seq > 1) s.editor.squash(mark, label);
}

function step(s: Session, dir: 'undo' | 'redo'): boolean {
  // AI upravuje projekt v dávce (most naživo, RC 2): Zpět vrátí celou dávku až po jejím konci (Přerušit).
  if (blockedByLock(s)) return false;
  const floor = undoFloor(s);
  // Rozkreslený tvar má přednost: ubere bod nebo číslo, řetěz stěn svou poslední stěnu (stroke.ts).
  if (undoInStroke(s, floor, dir)) {
    s.changed();
    // Znovu tvar jen podrží, nic nevrátilo.
    return dir === 'undo';
  }
  const done = dir === 'undo' ? s.editor.undo(floor) : s.editor.redo(floor);
  if (done) historyChanged(s);
  return done;
}

export const undoStep = (s: Session): boolean => step(s, 'undo');
export const redoStep = (s: Session): boolean => step(s, 'redo');
