// Stav okna Editoru 2D (ED2, příklad 1): který blok je otevřený a místo v historii při otevření. Hotovo
// sloučí úpravy do jednoho kroku Zpět „Upravit blok“, Zahodit vrátí model do stavu při otevření (jako
// Zrušit v režimu úprav skupiny). Model mění jen příkazy.
import type { HistoryMark, Id } from '@bim-light/core';
import { flag } from '../flags.ts';
import { blockedByLock } from './edit-lock.ts';
import { historyChanged, openUndoScope } from './history.ts';
import type { Session } from './session.ts';

interface Editor2DState {
  readonly blockId: Id;
  readonly mark: HistoryMark;
}

const states = new WeakMap<Session, Editor2DState>();

/** Otevřený blok, nebo null. */
export function editor2dBlock(s: Session): Id | null {
  const st = states.get(s);
  if (!st) return null;
  if (s.model.blocks?.[st.blockId]) return st.blockId;
  // Blok zmizel (AI block.delete, jiný projekt): okno se zavře a hranice Zpět zanikne s ním.
  states.delete(s);
  return null;
}

/** Otevře okno nad blokem; false = bez přepínače ed2 nebo blok neexistuje. */
export function openEditor2D(s: Session, blockId: Id): boolean {
  if (!flag('ed2') || !s.model.blocks?.[blockId]) return false;
  const st = states.get(s);
  if (st?.blockId === blockId) return true;
  if (st) closeEditor2D(s, true);
  const mark = openUndoScope(s, `editor2d:${blockId}`, () => editor2dBlock(s) === blockId);
  states.set(s, { blockId, mark });
  s.selection.clear();
  s.setTool('select');
  s.changed();
  return true;
}

/** Zavře okno: ok = Hotovo (jeden krok Zpět), jinak Zahodit (vrátí stav při otevření). */
export function closeEditor2D(s: Session, ok: boolean) {
  const st = states.get(s);
  if (!st || blockedByLock(s)) return;
  states.delete(s);
  if (ok) s.editor.squash(st.mark, 'Upravit blok');
  else s.editor.rollback(st.mark);
  historyChanged(s);
  s.selection.clear();
  s.setTool('select');
  s.changed();
}

/** Nový symbol z Knihovny 2D a rovnou otevřít (příklad 1); vrátí id bloku. */
export function newSymbol(s: Session): Id | null {
  const r = s.run('block.create', { purpose: 'symbol', units: 'paper' });
  const id = r.ok ? r.created[0] : undefined;
  if (!id) return null;
  openEditor2D(s, id);
  return id;
}
