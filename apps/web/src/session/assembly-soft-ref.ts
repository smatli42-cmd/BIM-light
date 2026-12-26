// Kus sestavy, ke kterému patří rozdělané čalounění v editoru sestavy: nástroj v ruce i vybraný panel drží stav u kusu
// (item-place-tool.ts, cabinet-board.ts), stejně jako v editoru skříně. Jen stav rozhraní.
import type { Id } from '@bim-light/core';
import { pickBoard } from './cabinet-board.ts';
import { placeToolOf, setPlaceTool } from './item-place-tool.ts';
import type { Session } from './session.ts';

const refs = new Map<Id, Id>();
export const softRefOf = (aId: Id): Id | undefined => refs.get(aId);
export const setSoftRef = (aId: Id, cabinetId: Id) => void refs.set(aId, cabinetId);

/** Výběr kusu, dílu nebo desky ukončí nástroj a zruší výběr panelu. */
export function dropSoft(s: Session, aId: Id) {
  const ref = refs.get(aId);
  if (!ref) return;
  refs.delete(aId);
  if (placeToolOf(ref)) setPlaceTool(s, ref, null);
  pickBoard(s, ref, null);
}
