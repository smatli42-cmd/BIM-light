import { pieceDrawingAddView, pieceDrawingCreate } from './create.ts';
import { pieceDrawingDelete, pieceDrawingSetCut, pieceDrawingUpdate } from './edit.ts';
import { pieceDrawingPlace } from './place.ts';

/** Příkazy výkresu kusu nábytku. */
export const PIECE_DRAWING_COMMANDS = [
  pieceDrawingCreate,
  pieceDrawingAddView,
  pieceDrawingUpdate,
  pieceDrawingSetCut,
  pieceDrawingPlace,
  pieceDrawingDelete,
] as const;
