// Klik do pohledu editoru skříně (připomínka uživatele 2026-12-11 / 6): vybere kteroukoli část v kterémkoli
// pohledu. Na čele první klik přihrádku, další klik na totéž místo prochází dílce pod kurzorem (dvířka,
// police za nimi…) a pak zase přihrádku; v řezu a půdorysu dílce. Ctrl / Shift přidá nebo ubere část.
// Spotřebič v přihrádce: klik na něj v řezu a půdorysu vybere jeho přihrádku (panel Spotřebič).
import {
  editorApplianceAt,
  editorBoardsAt,
  editorSpaceAt,
  isRailId,
  type CabinetEditorDrawing,
  type Id,
  type Vec2,
} from '@bim-light/core';
import { pickBoard, pickedBoardsOf, pickedSpacesOf, pickSpaces } from './cabinet-board.ts';
import { cutCabinet } from './cabinet-cut.ts';
import { paintClick } from './cabinet-paint-tool.ts';
import type { Session } from './session.ts';

const same = (a: readonly number[], b: readonly number[]) =>
  a.length === b.length && a.every((v, i) => v === b[i]);

/** Výběr klikem v bodě w (souřadnice kresby pohledu), tol = tolerance v mm kresby. */
export function editorPick(
  s: Session,
  id: Id,
  view: CabinetEditorDrawing,
  w: Vec2,
  add: boolean,
  tol: number,
  /** Panel nebo díl pod kurzorem (menu nábytku). */
  item: string | null = null,
  /** Menu nábytku: šatní tyč navrchu vybere hned první klik (maketa-menu-nabytku 2). */
  railFirst = false,
) {
  const found = s.model.cabinets?.[id];
  if (!found) return;
  const c = cutCabinet(found);
  const boards = editorBoardsAt(s.model, c, view, w, tol);
  if (paintClick(s, id, boards[0])) return;
  const space = view === 'front' ? editorSpaceAt(s.model, c, w) : editorApplianceAt(s.model, c, view, w);
  const sel = pickedBoardsOf(id);
  const top = item ?? (railFirst && boards[0] && isRailId(boards[0]) ? boards[0] : null);
  if (top && (add || sel[0] !== top)) return pickBoard(s, id, top, add);
  if (add) {
    if (sel.length || !space) return boards[0] ? pickBoard(s, id, boards[0], true) : undefined;
    return pickSpaces(s, id, [space], true);
  }
  // Opakovaný klik: přihrádka → dílce pod kurzorem → přihrádka.
  const spaces = pickedSpacesOf(id);
  const onSpace = space && spaces.length === 1 && same(spaces[0] as number[], space);
  const cur = sel.length === 1 ? boards.indexOf(sel[0] as string) : -1;
  if (onSpace && boards[0]) return pickBoard(s, id, boards[0]);
  if (cur >= 0 && cur + 1 < boards.length) return pickBoard(s, id, boards[cur + 1] as string);
  if (space) return pickSpaces(s, id, [space]);
  pickBoard(s, id, boards[0] ?? null);
}
