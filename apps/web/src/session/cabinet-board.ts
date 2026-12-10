// Vybraný dílec skříně (nábytek N1b): dílec zvolený v info boxu se zvýrazní v půdorysu a dostane úchopy.
// Jen stav rozhraní (neukládá se, nepatří do Zpět); platí, dokud je vybraná jediná skříň, ke které patří.
import type { Board, Cabinet, Id, Model } from '@bim-light/core';
import type { Session } from './session.ts';

let picked: { readonly cabinetId: Id; readonly boardId: string } | null = null;

/** Id vybraného dílce skříně (bez ohledu na výběr; pro obrys v půdorysu). */
export const pickedBoardOf = (cabinetId: Id): string | null =>
  picked?.cabinetId === cabinetId ? picked.boardId : null;

/** Vybraný dílec jediné vybrané skříně. */
export function pickedBoard(s: Session): { c: Cabinet; b: Board } | null {
  const id = s.selection.sole('cabinetIds');
  return id ? boardIn(s.model, id) : null;
}

function boardIn(m: Model, cabinetId: Id): { c: Cabinet; b: Board } | null {
  const c = m.cabinets[cabinetId];
  const boardId = pickedBoardOf(cabinetId);
  const b = c && boardId ? c.boards.find((x) => x.id === boardId) : undefined;
  return c && b ? { c, b } : null;
}

/** Zvolí dílec (null = žádný) a překreslí rozhraní. */
export function pickBoard(s: Session, cabinetId: Id, boardId: string | null) {
  picked = boardId ? { cabinetId, boardId } : null;
  s.changed();
}
