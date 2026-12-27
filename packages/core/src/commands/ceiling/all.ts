// Příkazy podhledů (návrh podhledů, etapy P1 až P3).
import { ceilingCreate } from './create.ts';
import { ceilingDelete, ceilingSetOutline, ceilingUpdate } from './edit.ts';
import { ceilingAddLevel, ceilingDeleteLevel, ceilingOrderLevel } from './level.ts';
import { ceilingMoveLevel, ceilingUpdateLevel } from './level-edit.ts';
import {
  ceilingTypeCreate,
  ceilingTypeDelete,
  ceilingTypeDuplicate,
  ceilingTypePurgeUnused,
  ceilingTypeUpdate,
} from './type.ts';

export const CEILING_COMMANDS = [
  ceilingCreate,
  ceilingUpdate,
  ceilingSetOutline,
  ceilingDelete,
  ceilingAddLevel,
  ceilingUpdateLevel,
  ceilingMoveLevel,
  ceilingOrderLevel,
  ceilingDeleteLevel,
  ceilingTypeCreate,
  ceilingTypeUpdate,
  ceilingTypeDuplicate,
  ceilingTypeDelete,
  ceilingTypePurgeUnused,
];
