// Příkazy výkresů (návrh výkresových listů 3.9, etapa V2): složky, výkresy a kresby na nich.
import { SHEET_FOLDER_COMMANDS } from './folder.ts';
import { SHEET_DRAWING_COMMANDS } from './place.ts';
import { SHEET_EDIT_COMMANDS } from './sheet.ts';
import { ORGANIZER_VIEW_COMMANDS } from './views.ts';
import { SHEET_SCHEDULE_COMMANDS } from './schedule.ts';
import { SHEET_COPY_COMMANDS } from './copy.ts';
import { sheetCropDrawing } from './crop.ts';
import { SHEET_TITLE_COMMANDS } from './title.ts';
import { TITLE_BLOCK_COMMANDS } from './title-block.ts';
import { titleBlockAddField } from './title-block-field.ts';
import { sheetMoveIntoFrame } from './into-frame.ts';
import { sheetFitFormat } from './fit.ts';
import { sheetSetFrame } from './frame.ts';
import { TITLE_BLOCK_DIM_COMMANDS } from './title-block-dim.ts';

export const SHEET_COMMANDS = [
  ...SHEET_FOLDER_COMMANDS,
  ...SHEET_EDIT_COMMANDS,
  ...SHEET_DRAWING_COMMANDS,
  sheetMoveIntoFrame,
  ...SHEET_COPY_COMMANDS,
  ...ORGANIZER_VIEW_COMMANDS,
  ...SHEET_SCHEDULE_COMMANDS,
  sheetCropDrawing,
  ...SHEET_TITLE_COMMANDS,
  ...TITLE_BLOCK_COMMANDS,
  titleBlockAddField,
  sheetFitFormat,
  sheetSetFrame,
  ...TITLE_BLOCK_DIM_COMMANDS,
] as const;
