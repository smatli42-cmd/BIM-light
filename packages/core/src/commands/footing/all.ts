// Příkazy základů (návrh základů, etapa Z1).
import { footingCreate, footingDelete, footingResetManual, footingSetType, footingUpdate } from './edit.ts';
import { footingTypeCreate, footingTypeDelete, footingTypeDuplicate, footingTypeUpdate } from './type.ts';
import { createUnderWalls } from './under-walls.ts';

export const FOOTING_COMMANDS = [
  createUnderWalls,
  footingCreate,
  footingUpdate,
  footingSetType,
  footingResetManual,
  footingDelete,
  footingTypeCreate,
  footingTypeUpdate,
  footingTypeDuplicate,
  footingTypeDelete,
];
