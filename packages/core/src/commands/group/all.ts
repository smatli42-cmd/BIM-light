// Příkazy skupin prvků (pravidla-interakce: Skupiny prvků) pro registr jádra.
import { groupCopy } from './copy.ts';
import { groupTransform } from './transform.ts';
import { groupCreate, groupUngroup } from './create.ts';
import { groupDelete, groupDetach, groupRename, groupSetMembers } from './edit.ts';
import { groupExclude, groupRestore } from './exclude.ts';
import { groupSetOffset, groupSetOrigin } from './origin.ts';
import { groupCopyToStoreys, groupSetType } from './type.ts';
import { groupToAssembly } from './to-assembly.ts';

export const GROUP_COMMANDS = [
  groupCreate,
  groupUngroup,
  groupRename,
  groupDetach,
  groupSetMembers,
  groupCopy,
  groupTransform,
  groupDelete,
  groupExclude,
  groupRestore,
  groupSetOrigin,
  groupSetOffset,
  groupSetType,
  groupCopyToStoreys,
  groupToAssembly,
] as const;
