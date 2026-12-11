// Příkazy výkresů (návrh výkresových listů 3.9, etapa V2): složky, výkresy a kresby na nich.
import { SHEET_FOLDER_COMMANDS } from './folder.ts';
import { SHEET_DRAWING_COMMANDS } from './place.ts';
import { SHEET_EDIT_COMMANDS } from './sheet.ts';

export const SHEET_COMMANDS = [
  ...SHEET_FOLDER_COMMANDS,
  ...SHEET_EDIT_COMMANDS,
  ...SHEET_DRAWING_COMMANDS,
] as const;
