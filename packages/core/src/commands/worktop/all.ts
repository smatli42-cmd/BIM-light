// Příkazy pracovní desky (E4e).
import { worktopSetCorners } from './corners.ts';
import { worktopCreate, worktopDelete, worktopUpdate } from './edit.ts';

export const WORKTOP_COMMANDS = [worktopCreate, worktopUpdate, worktopDelete, worktopSetCorners];
