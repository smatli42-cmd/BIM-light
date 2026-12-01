// Příkazy vikýře (prvky stavby 15) pro registr jádra – registrují se se střechami (roof/all.ts).
import { dormerCreate } from './create.ts';
import { dormerDelete, dormerDetach, dormerRestore, dormerUpdate } from './edit.ts';
import { DORMER_TYPE_COMMANDS } from './type.ts';

export const DORMER_COMMANDS = [
  dormerCreate,
  dormerUpdate,
  dormerDelete,
  dormerDetach,
  dormerRestore,
  ...DORMER_TYPE_COMMANDS,
] as const;
