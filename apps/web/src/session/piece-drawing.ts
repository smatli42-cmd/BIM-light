// Výkres kusu nábytku z rozhraní: jeden klik založí pohledy a otevře čelo, volba pohledů, část z vybraných dílců a list.
// Vše jen příkazy pieceDrawing.* (stejně jako AI).
import {
  drawingOfPiece,
  pieceDrawingName,
  pieceDrawingsOf,
  pieceSections,
  pieceViews3d,
  type Id,
  type PieceDrawing,
  type PieceViewSide,
} from '@bim-light/core';
import { open3DView } from '../view3d/state.ts';
import { openSection, openSheet, windowSheet } from './section-windows.ts';
import type { Session } from './session.ts';

/** Co výkres má mít: strany a případně 3D. */
export interface PieceChoice {
  readonly sides: readonly PieceViewSide[];
  readonly view3d: boolean;
}

/** Otevře výkres kusu: čelo, jinak první pohled (nebo 3D). */
export function openPieceDrawing(s: Session, d: PieceDrawing) {
  const views = pieceSections(s.model, d.id);
  const first = views.find((x) => x.piece.side === 'front') ?? views[0];
  if (first) return openSection(s, first.id);
  const v = pieceViews3d(s.model, d.id)[0];
  if (v) open3DView(s, v.id);
}

/** Založí výkres kusu (nebo jeho části) a otevře ho; hotový jen otevře. */
export function makePieceDrawing(s: Session, targetId: Id, choice: PieceChoice, boards?: readonly string[]) {
  const have = boards ? null : drawingOfPiece(s.model, targetId);
  if (have) return openPieceDrawing(s, have);
  const r = s.run('pieceDrawing.create', {
    targetId,
    ...(choice.sides.length && { sides: choice.sides }),
    ...(choice.view3d && { view3d: true }),
    ...(boards && { parts: [{ id: targetId, boards }] }),
  });
  const d = r.ok ? s.model.pieceDrawings[String(r.output?.['drawingId'])] : undefined;
  if (!d) return;
  openPieceDrawing(s, d);
  s.toast(`${pieceDrawingName(s.model, d)}: pohledy jsou v Obsahu › Projekt, do Pohledů je dá nabídka ⋯.`);
}

/** Zapne nebo vypne jeden pohled hotového výkresu. */
export function togglePieceView(s: Session, d: PieceDrawing, side: PieceViewSide | '3d', on: boolean) {
  if (on)
    return s.run('pieceDrawing.create', {
      targetId: d.targetId,
      ...(d.parts && { parts: d.parts }),
      ...(side === '3d' ? { view3d: true } : { sides: [side] }),
    });
  if (side === '3d') {
    const v = pieceViews3d(s.model, d.id)[0];
    return v && s.run('view3d.delete', { viewId: v.id });
  }
  const gone = pieceSections(s.model, d.id).filter((x) => x.piece.side === side);
  return gone.length ? s.run('selection.delete', { sectionIds: gone.map((x) => x.id) }) : undefined;
}

/** Vloží pohledy na otevřený list, jinak na nový, a list otevře. */
export function placePieceDrawing(s: Session, d: PieceDrawing) {
  const open = windowSheet(s, s.active);
  const r = s.run('pieceDrawing.place', { drawingId: d.id, ...(open && { sheetId: open.id }) });
  if (!r.ok) return;
  const id = open?.id ?? r.created[0];
  if (id) openSheet(s, id);
}

/** Výkresy částí kusu. */
export const partDrawings = (s: Session, targetId: Id): PieceDrawing[] =>
  pieceDrawingsOf(s.model).filter((d) => d.parts && d.targetId === targetId);
