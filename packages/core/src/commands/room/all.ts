// Příkazy místností (prvky stavby 9) pro registr jádra.
import { roomCategoryCreate, roomCategoryDelete, roomCategoryUpdate, styleSetRoomStamp } from './category.ts';
import { roomCreate, roomDelete } from './room.ts';
import { roomUpdate } from './update.ts';
import { ROOM_LEADER_COMMANDS } from './leader.ts';

export const ROOM_COMMANDS = [
  roomCreate,
  roomUpdate,
  roomDelete,
  roomCategoryCreate,
  roomCategoryUpdate,
  roomCategoryDelete,
  styleSetRoomStamp,
  ...ROOM_LEADER_COMMANDS,
] as const;
