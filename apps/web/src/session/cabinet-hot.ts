// Dílce zvýrazněné najetím na varování v panelu nábytku („Police d8“); jen zobrazení, výběr se nemění.
import type { Id } from '@bim-light/core';
import type { Session } from './session.ts';

let hot: { readonly cabinetId: Id; readonly boardId: string } | null = null;

export const hotBoardOf = (cabinetId: Id): string | null =>
  hot?.cabinetId === cabinetId ? hot.boardId : null;

export function setHotBoard(s: Session, cabinetId: Id, boardId: string | null) {
  if (hotBoardOf(cabinetId) === boardId) return;
  hot = boardId ? { cabinetId, boardId } : null;
  s.changed('cursor');
}
