// Příkazy základů (návrh základů, etapa Z1).
import { footingCreate, footingDelete, footingResetManual, footingSetType, footingUpdate } from './edit.ts';
import { footingTypeDelete, footingTypeDuplicate, footingTypePurgeUnused } from './type-manage.ts';
import { footingTypeCreate, footingTypeUpdate } from './type.ts';
import { footingAlignToWall, projectSetFoundationRules } from './check-fix.ts';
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
  footingTypePurgeUnused,
  footingAlignToWall,
  projectSetFoundationRules,
];
