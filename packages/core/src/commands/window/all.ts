// Příkazy oken a dveří (etapa 4) pro registr.
import { openingFlipFill, openingRemoveFill, openingSetFill, windowPlace } from './fill.ts';
import {
  windowTypeCopyGrid,
  windowTypeMergePanel,
  windowTypeResetGrid,
  windowTypeSetGrid,
  windowTypeSetPanel,
  windowTypeSetSplit,
  windowTypeSplitPanel,
} from './grid.ts';
import { openingSetReveal } from './reveal.ts';
import { windowSetShading } from './shading.ts';
import { openingSetInsulationOverlap, openingSetSillShape } from './sill.ts';
import { TAG_COMMANDS } from './tags.ts';
import { windowTypeDuplicate } from './type-copy.ts';
import { windowTypeCreate, windowTypeDelete, windowTypeUpdate } from './type.ts';

export const WINDOW_COMMANDS = [
  windowPlace,
  openingSetFill,
  openingRemoveFill,
  openingFlipFill,
  openingSetSillShape,
  openingSetInsulationOverlap,
  openingSetReveal,
  windowSetShading,
  ...TAG_COMMANDS,
  windowTypeCreate,
  windowTypeUpdate,
  windowTypeDuplicate,
  windowTypeDelete,
  windowTypeSplitPanel,
  windowTypeMergePanel,
  windowTypeSetPanel,
  windowTypeSetSplit,
  windowTypeSetGrid,
  windowTypeResetGrid,
  windowTypeCopyGrid,
] as const;
