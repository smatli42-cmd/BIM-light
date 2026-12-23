// Příkazy úprav povrchů (prvky stavby 9) pro registr jádra.
import { coveringAssign, coveringSetZones } from './assign.ts';
import { coveringSetOrigin, coveringSetTileWrap } from './origin.ts';
import { coveringClearOverrides, coveringRemoveZone, coveringSetZone, coveringSplitZone } from './zone.ts';
import { coveringAddRegion, coveringRemoveRegion, coveringUpdateRegion } from './region.ts';
import { coveringDivide, coveringDivideGrid } from './division.ts';
import {
  coveringMergeParts,
  coveringMoveDivider,
  coveringRemoveDivider,
  coveringSetPart,
  coveringUnmergePart,
} from './division-parts.ts';
import { styleSetTileJoints } from './style.ts';
import { coveringTypeCreate, coveringTypeUpdate } from './type.ts';
import { coveringTypeDuplicate, coveringTypePurgeUnused } from './type-copy.ts';
import { coveringTypeDelete } from './type-delete.ts';
import { coveringTypeLoad } from './type-load.ts';

export const COVERING_COMMANDS = [
  coveringTypeCreate,
  coveringTypeUpdate,
  coveringTypeDuplicate,
  coveringTypeDelete,
  coveringTypePurgeUnused,
  coveringTypeLoad,
  coveringSetZones,
  coveringAssign,
  coveringSetZone,
  coveringSplitZone,
  coveringRemoveZone,
  coveringClearOverrides,
  coveringAddRegion,
  coveringUpdateRegion,
  coveringRemoveRegion,
  coveringDivide,
  coveringDivideGrid,
  coveringMergeParts,
  coveringSetPart,
  coveringUnmergePart,
  coveringMoveDivider,
  coveringRemoveDivider,
  coveringSetOrigin,
  coveringSetTileWrap,
  styleSetTileJoints,
] as const;
