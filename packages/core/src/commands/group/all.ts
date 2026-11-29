// Příkazy skupin prvků (pravidla-interakce: Skupiny prvků) pro registr jádra.
import { groupCopy } from './copy.ts';
import { groupTransform } from './transform.ts';
import { groupCreate, groupUngroup } from './create.ts';
import { groupDelete, groupDetach, groupRename, groupSetMembers } from './edit.ts';

export const GROUP_COMMANDS = [
  groupCreate,
  groupUngroup,
  groupRename,
  groupDetach,
  groupSetMembers,
  groupCopy,
  groupTransform,
  groupDelete,
] as const;
