// Příkazy vikýře (prvky stavby 15) pro registr jádra – registrují se se střechami (roof/all.ts).
import { dormerCompose } from './compose.ts';
import { dormerCreate } from './create.ts';
import { dormerDelete, dormerDetach, dormerRestore, dormerUpdate } from './edit.ts';
import { DORMER_TYPE_COMMANDS } from './type.ts';
import { DORMER_TYPE_MANAGE_COMMANDS } from './type-manage.ts';

export const DORMER_COMMANDS = [
  dormerCreate,
  dormerUpdate,
  dormerDelete,
  dormerDetach,
  dormerCompose,
  dormerRestore,
  ...DORMER_TYPE_COMMANDS,
  ...DORMER_TYPE_MANAGE_COMMANDS,
] as const;
