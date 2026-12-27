// Sloučit přihrádky podle výběru: popisek předem řekne, co zmizí (připomínka uživatele 2026-12-27), a vybraná příčka
// nebo pevná police se zruší hned.
import { barOfBoard, laidSpaces, nodeAt, spacesOf, type Board, type Cabinet } from '@bim-light/core';
import { pickBoard, pickedBoardsOf, pickedSpacesOf } from '../../session/cabinet-board.ts';
import { plural } from '../cabinet-panel/summary.ts';
import type { Ctx } from './targets.ts';

/** Vybrané příčky a pevné police, které dělí přihrádky. */
export const pickedBars = (c: Cabinet): readonly Board[] =>
  pickedBoardsOf(c.id).flatMap((id) => (barOfBoard(c, id) ? c.boards.filter((b) => b.id === id) : []));

/** Kolik přihrádek se slije, když je vybraná jediná: celé dělení, ve kterém leží. */
function wholeRow(c: Cabinet): number {
  const path = pickedSpacesOf(c.id)[0];
  if (!path) return 0;
  const at = nodeAt(spacesOf(c), path).kind === 'split' ? path : path.slice(0, -1);
  return laidSpaces(c).spaces.filter((s) => at.every((v, i) => s.path[i] === v)).length;
}

export function joinLabel(c: Cabinet): string {
  if (pickedSpacesOf(c.id).length > 1) return 'Sloučit vybrané';
  const n = wholeRow(c);
  return n > 2
    ? `Zrušit celé dělení (${plural(n, 'přihrádka', 'přihrádky', 'přihrádek')})`
    : 'Sloučit s vedlejší';
}

/** Poznámka pod obrázkem Sloučit přihrádky. */
export function joinNote({ c }: Ctx): string | undefined {
  if (pickedSpacesOf(c.id).length > 1) return 'jen vybrané';
  const n = wholeRow(c);
  if (n > 1) return n > 2 ? `celé dělení, všech ${n}` : 's vedlejší';
  return pickedBars(c).length ? 'přes tuhle desku' : undefined;
}

/** Zruší vybrané příčky a pevné police i s dělením jedním krokem Zpět; ze zdvojené mizí obě desky. */
export function joinPickedBars({ s, c }: Ctx) {
  const key = (b: Board) => b.gen?.split(':').slice(0, 3).join(':');
  const keys = new Set(pickedBars(c).map(key));
  const boardIds = c.boards.filter((b) => b.gen && keys.has(key(b))).map((b) => b.id);
  if (s.run('cabinet.deleteBoards', { cabinetId: c.id, boardIds }).ok) pickBoard(s, c.id, null);
}
