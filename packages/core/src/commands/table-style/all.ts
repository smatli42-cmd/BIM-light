import { scheduleResetLook, scheduleSetLook, scheduleSetStyle } from './look.ts';
import { tableStyleCreate, tableStyleDelete, tableStyleSave, tableStyleUpdate } from './style.ts';

export const TABLE_STYLE_COMMANDS = [
  scheduleSetLook,
  scheduleSetStyle,
  scheduleResetLook,
  tableStyleSave,
  tableStyleCreate,
  tableStyleUpdate,
  tableStyleDelete,
] as const;
