// Příkazy profilů (ED5; jádro převzato z A3a): knihovna projektu a Použít obrys z kresby bloku.
import { profileApply } from './apply.ts';
import { profileCreate, profileDelete, profileDuplicate, profileToDrawn, profileUpdate } from './library.ts';

export const PROFILE_COMMANDS = [
  profileCreate,
  profileUpdate,
  profileDuplicate,
  profileToDrawn,
  profileApply,
  profileDelete,
] as const;
