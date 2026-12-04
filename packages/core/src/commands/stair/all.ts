// Příkazy schodiště (katalog-schodiste, S1) pro registr jádra.
import { stairCreate, stairCreatePreset } from './create.ts';
import { stairDelete, stairUpdate } from './edit.ts';
import { STAIR_SUPPORT_COMMANDS } from './supports.ts';
import { STAIR_TYPE_COMMANDS } from './type.ts';

export const STAIR_COMMANDS = [
  stairCreate,
  stairCreatePreset,
  stairUpdate,
  stairDelete,
  ...STAIR_SUPPORT_COMMANDS,
  ...STAIR_TYPE_COMMANDS,
] as const;
