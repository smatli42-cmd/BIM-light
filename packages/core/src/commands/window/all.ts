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
import { openingSetSillShape } from './sill.ts';
import { windowTypeCreate, windowTypeDelete, windowTypeDuplicate, windowTypeUpdate } from './type.ts';

export const WINDOW_COMMANDS = [
  windowPlace,
  openingSetFill,
  openingRemoveFill,
  openingFlipFill,
  openingSetSillShape,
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
