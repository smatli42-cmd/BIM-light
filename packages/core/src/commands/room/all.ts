// Příkazy místností (prvky stavby 9) pro registr jádra.
import { roomCategoryCreate, roomCategoryDelete, roomCategoryUpdate } from './category.ts';
import { roomCreate, roomDelete } from './room.ts';
import { roomRenumber } from './renumber.ts';
import { roomUpdate } from './update.ts';
import { ROOM_LEADER_COMMANDS } from './leader.ts';

export const ROOM_COMMANDS = [
  roomCreate,
  roomUpdate,
  roomRenumber,
  roomDelete,
  roomCategoryCreate,
  roomCategoryUpdate,
  roomCategoryDelete,
  ...ROOM_LEADER_COMMANDS,
] as const;
