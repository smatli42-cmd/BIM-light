// Příkazy podhledů (návrh podhledů, etapy P1 a P2).
import { ceilingCreate } from './create.ts';
import { ceilingDelete, ceilingSetOutline, ceilingUpdate } from './edit.ts';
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
  ceilingTypeCreate,
  ceilingTypeUpdate,
  ceilingTypeDuplicate,
  ceilingTypeDelete,
  ceilingTypePurgeUnused,
];
