// Stav okna Editoru 2D (ED2, příklad 1): který blok je otevřený a místo v historii při otevření. Hotovo
// sloučí úpravy do jednoho kroku Zpět „Upravit blok“, Zahodit vrátí model do stavu při otevření (jako
// Zrušit v režimu úprav skupiny). Model mění jen příkazy.
import {
  outlineBlockOwner,
  pathBlockOwner,
  bentBlockOwner,
  profileOfBlock,
  symbolBlockOwner,
  type HistoryMark,
  type Id,
} from '@bim-light/core';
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

/** Otevře okno nad blokem; false = blok neexistuje. */
export function openEditor2D(s: Session, blockId: Id): boolean {
  if (!s.model.blocks?.[blockId]) return false;
  const st = states.get(s);
  if (st?.blockId === blockId) return true;
  if (st) closeEditor2D(s, true, 'try');
  const mark = openUndoScope(s, `editor2d:${blockId}`, () => editor2dBlock(s) === blockId);
  states.set(s, { blockId, mark });
  s.selection.clear();
  s.setTool('select');
  s.changed();
  return true;
}

/**
 * Použít profil = obrys z kresby (ED5, Rozhodl Code 51): `apply` = chyba nechá okno otevřené, `try` = zavře
 * i s chybou (profil zůstane v předchozím tvaru), `skip` = Zavřít bez použití.
 */
export type ProfileClose = 'apply' | 'try' | 'skip';

/**
 * Zavře okno: ok = Hotovo (jeden krok Zpět), jinak Zahodit (vrátí stav při otevření). U bloku profilu Hotovo
 * nejdřív spustí profile.apply v témže kroku, u obrysu dílce cabinet.applyBoardOutline (A3b); false = okno
 * zůstalo otevřené (obrys má chybu).
 */
export function closeEditor2D(s: Session, ok: boolean, profile: ProfileClose = 'apply'): boolean {
  const st = states.get(s);
  if (!st || blockedByLock(s)) return false;
  const apply = ok && profile !== 'skip' ? applyOf(s, st.blockId) : null;
  if (apply) {
    const r = profile === 'apply' ? s.run(...apply) : s.editor.execute(...apply);
    if (!r.ok && profile === 'apply') return false;
  }
  states.delete(s);
  if (ok) s.editor.squash(st.mark, 'Upravit blok');
  else s.editor.rollback(st.mark);
  historyChanged(s);
  s.selection.clear();
  s.setTool('select');
  s.changed();
  return true;
}

/** Příkaz, kterým Hotovo uloží tvar z kresby: profil (ED5), obrys dílce, dráha lišty (A3b), ohýbané desky (A3d) a značka typu předmětu (Z3); null = jen kresba. */
function applyOf(s: Session, blockId: Id): [string, Record<string, unknown>] | null {
  const p = profileOfBlock(s.model, blockId);
  if (p) return ['profile.apply', { profileId: p.id }];
  const o = outlineBlockOwner(s.model, blockId);
  if (o) return ['cabinet.applyBoardOutline', { cabinetId: o.cabinet.id, boardId: o.board.id }];
  const w = pathBlockOwner(s.model, blockId);
  if (w) return ['cabinet.applyProfilePath', { cabinetId: w.cabinet.id, partId: w.part.id }];
  // Dráha ohýbané desky (A3d).
  const b = bentBlockOwner(s.model, blockId);
  if (b) return ['cabinet.applyBentPath', { cabinetId: b.cabinet.id, id: b.board.id }];
  // Značka typu předmětu (Z3).
  const k = symbolBlockOwner(s.model, blockId);
  return k ? ['itemType.applySymbol', { ...k }] : null;
}

/** Nový symbol z Knihovny 2D a rovnou otevřít (příklad 1); vrátí id bloku. */
export function newSymbol(s: Session): Id | null {
  const r = s.run('block.create', { purpose: 'symbol', units: 'paper' });
  const id = r.ok ? r.created[0] : undefined;
  if (!id) return null;
  openEditor2D(s, id);
  return id;
}
