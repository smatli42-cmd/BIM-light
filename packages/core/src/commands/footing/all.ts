// Příkazy základů (návrh základů, etapy Z1 až Z4).
import { footingCreate, footingResize } from './create.ts';
import { footingDelete, footingResetManual, footingSetType, footingUpdate } from './edit.ts';
import { footingAddOpening, footingRemoveOpening, footingUpdateOpening } from './openings.ts';
import { footingAddStep, footingRemoveStep, footingUpdateStep } from './steps.ts';
import { footingTypeDelete, footingTypeDuplicate, footingTypePurgeUnused } from './type-manage.ts';
import { footingTypeCreate, footingTypeUpdate } from './type.ts';
import { footingAlignToWall, projectSetFoundationRules } from './check-fix.ts';
import { foundationAnnotate } from './annotate.ts';
import { FOOTING_DRAWING_COMMANDS } from './drawing.ts';
import { createUnderWalls } from './under-walls.ts';

export const FOOTING_COMMANDS = [
  createUnderWalls,
  foundationAnnotate,
  footingCreate,
  footingUpdate,
  footingResize,
  footingSetType,
  footingResetManual,
  footingDelete,
  footingAddStep,
  footingUpdateStep,
  footingRemoveStep,
  footingAddOpening,
  footingUpdateOpening,
  footingRemoveOpening,
  ...FOOTING_DRAWING_COMMANDS,
  footingTypeCreate,
  footingTypeUpdate,
  footingTypeDuplicate,
  footingTypeDelete,
  footingTypePurgeUnused,
  footingAlignToWall,
  projectSetFoundationRules,
];
