// Příkazy otvorů ve stěně (plán stěn Z4, rozdělení commands/all.ts kvůli velikosti, základ 33).
import { openingCreate } from './create.ts';
import { openingDelete, openingMove, openingUpdate } from './edit.ts';
import { openingCopy, openingMirror } from './copy.ts';
import { openingSetFloorSplit } from './floor.ts';
import { openingSetPlanDisplay } from './plan-display.ts';

export const OPENING_COMMANDS = [
  openingCreate,
  openingMove,
  openingUpdate,
  openingSetFloorSplit,
  openingSetPlanDisplay,
  openingDelete,
  openingCopy,
  openingMirror,
];
