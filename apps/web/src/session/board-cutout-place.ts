// Výřez dílce čekající na umístění kliknutím v editoru skříně (připomínka uživatele 2026-12-13, 2. kolo):
// panel dílce › Přidat výřez; velký pohled editoru se přepne na pohled, kde dílec leží v rovině výkresu, a
// klik do dílce výřez položí (cutout.add). Jen stav rozhraní (neukládá se, nepatří do Zpět).
import type { AccessoryKind } from '@bim-light/core';
import type { Session } from './session.ts';

export interface BoardCutoutPlacing {
  readonly cabinetId: string;
  readonly boardId: string;
  readonly width: number;
  readonly depth: number;
  readonly radius: number;
  /** Pohled editoru, kde dílec leží v rovině výkresu (velký pohled se na něj přepne). */
  readonly view: 'front' | 'section' | 'plan';
  /** Doplněk stolu (atyp A4): klik do desky ho přidá (cabinet.addAccessory) místo výřezu. */
  readonly accessory?: AccessoryKind;
}

let placing: BoardCutoutPlacing | null = null;

export const boardCutoutPlacing = (cabinetId: string): BoardCutoutPlacing | null =>
  placing?.cabinetId === cabinetId ? placing : null;

export function startBoardCutoutPlacing(s: Session, p: BoardCutoutPlacing | null) {
  placing = p;
  s.changed();
}
