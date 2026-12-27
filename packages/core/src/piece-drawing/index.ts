// Výkres kusu nábytku – veřejné rozhraní jádra pro web.
export * from './types.ts';
export { pieceDrawingsOf, pieceScope } from './scope.ts';
export {
  drawingOfPiece,
  pieceDrawingName,
  pieceLabel,
  pieceSections,
  pieceViewName,
  pieceViews3d,
  sameIds,
} from './names.ts';
export { pieceViewGroups, pieceViewRows, type PieceViewGroup, type PieceViewRow } from './in-views.ts';
export { cutReach, piecePlace } from './lines.ts';
export { otherLook, PIECE_LOOK_NAMES, pieceLook } from './look.ts';
export { pieceCutAt, pieceCutPlace, pieceCutPosition, snapPieceCut } from './cut-pick.ts';
export { drawPieceCuts } from './cut-marks.ts';
