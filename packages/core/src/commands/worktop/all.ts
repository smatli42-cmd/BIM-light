// Příkazy pracovní desky (E4e).
import { worktopSetCorners } from './corners.ts';
import { worktopCreate, worktopDelete, worktopUpdate } from './edit.ts';
import { worktopSetJunction } from './junction.ts';

export const WORKTOP_COMMANDS = [
  worktopCreate,
  worktopUpdate,
  worktopDelete,
  worktopSetCorners,
  worktopSetJunction,
];
