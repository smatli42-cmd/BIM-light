// Stav okna Editoru 2D (ED2, příklad 1): který blok je otevřený a místo v historii při otevření. Hotovo
// sloučí úpravy do jednoho kroku Zpět „Upravit blok“, Zahodit vrátí model do stavu při otevření (jako
// Zrušit v režimu úprav skupiny). Model mění jen příkazy.
import {
  outlineBlockOwner,
  pathBlockOwner,
  bentBlockOwner,
  profileOfBlock,
  symbolBlockOwner,
  type CustomTemplate,
  type HistoryMark,
  type Id,
} from '@bim-light/core';
import { blockedByLock } from './edit-lock.ts';
import { resetEditorLayers } from './editor2d-layers.ts';
import { historyChanged, openUndoScope } from './history.ts';
import type { Session } from './session.ts';

/** Obrys dílu vlastní šablony (PS7); `from` = místo v historii před založením pracovního bloku. */
export interface OutlinedPart {
  readonly templateId: Id;
  readonly partId: string;
  readonly from: HistoryMark;
  /** Šablona při otevření; Hotovo beze změny po sobě nenechá krok Zpět. */
  readonly before: CustomTemplate;
}

interface Editor2DState {
  readonly blockId: Id;
  readonly mark: HistoryMark;
  readonly part?: OutlinedPart;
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

/** Díl šablony, jehož obrys se v okně kreslí. */
export const editor2dPart = (s: Session): OutlinedPart | null =>
  (editor2dBlock(s) && states.get(s)?.part) || null;

/** Otevře okno nad blokem; false = blok neexistuje. */
export function openEditor2D(s: Session, blockId: Id, part?: OutlinedPart): boolean {
  if (!s.model.blocks?.[blockId]) return false;
  const st = states.get(s);
  if (st?.blockId === blockId) return true;
  // Pod dávkou AI by Zahodit vrátilo i její změny (RD-28).
  if (blockedByLock(s)) return false;
  if (st) closeEditor2D(s, true, 'try');
  const scope = openUndoScope(s, `editor2d:${blockId}`, () => editor2dBlock(s) === blockId);
  states.set(s, { blockId, mark: part?.from ?? scope, ...(part && { part }) });
  resetEditorLayers(s);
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
  const apply = ok && profile !== 'skip' ? applyOf(s, st) : null;
  if (apply) {
    const r = profile === 'apply' ? s.run(...apply) : s.editor.execute(...apply);
    if (!r.ok && profile === 'apply') return false;
    // Kresba obrysu dílu šablony mimo okno neexistuje: co nejde použít, zmizí i s blokem.
    if (st.part && (!r.ok || sameTemplate(s, st.part))) ok = false;
  }
  states.delete(s);
  if (ok) s.editor.squash(st.mark, st.part ? 'Obrys dílu' : 'Upravit blok');
  else s.editor.rollback(st.mark);
  historyChanged(s);
  s.selection.clear();
  s.setTool('select');
  s.changed();
  return true;
}

const sameTemplate = (s: Session, p: OutlinedPart) =>
  JSON.stringify(s.model.itemTemplates[p.templateId]) === JSON.stringify(p.before);

/** Příkaz, kterým Hotovo uloží tvar z kresby: profil (ED5), obrys dílce, dráha lišty (A3b), ohýbané desky (A3d) a značka typu předmětu (Z3); null = jen kresba. */
function applyOf(s: Session, st: Editor2DState): [string, Record<string, unknown>] | null {
  const { blockId, part } = st;
  if (part) return ['itemTemplate.applyOutline', { id: part.templateId, partId: part.partId, blockId }];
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
