// Příkazy základů (návrh základů, etapy Z1 a Z2).
import { footingCreate, footingResize } from './create.ts';
import { footingDelete, footingResetManual, footingSetType, footingUpdate } from './edit.ts';
import { footingTypeDelete, footingTypeDuplicate, footingTypePurgeUnused } from './type-manage.ts';
import { footingTypeCreate, footingTypeUpdate } from './type.ts';
import { footingAlignToWall, projectSetFoundationRules } from './check-fix.ts';
import { createUnderWalls } from './under-walls.ts';

export const FOOTING_COMMANDS = [
  createUnderWalls,
  footingCreate,
  footingUpdate,
  footingResize,
  footingSetType,
  footingResetManual,
  footingDelete,
  footingTypeCreate,
  footingTypeUpdate,
  footingTypeDuplicate,
  footingTypeDelete,
  footingTypePurgeUnused,
  footingAlignToWall,
  projectSetFoundationRules,
];
