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
