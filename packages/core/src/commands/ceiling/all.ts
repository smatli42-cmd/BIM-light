// Příkazy podhledů (návrh podhledů, etapy P1 až P4).
import { ceilingCreate } from './create.ts';
import { ceilingDelete, ceilingSetOutline, ceilingUpdate } from './edit.ts';
import { ceilingSetEdge, ceilingSetWallEdge } from './edge.ts';
import {
  edgeTypeCreate,
  edgeTypeDelete,
  edgeTypeDuplicate,
  edgeTypePurgeUnused,
  edgeTypeUpdate,
} from './edge-type.ts';
import { CEILING_FIXTURE_COMMANDS } from './fixture.ts';
import { ceilingCreateIsland, ceilingUpdateIsland } from './island.ts';
import { ceilingCreateSheet } from './sheet.ts';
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
  ceilingCreateIsland,
  ceilingUpdateIsland,
  ceilingUpdate,
  ceilingSetOutline,
  ceilingDelete,
  ceilingAddLevel,
  ceilingUpdateLevel,
  ceilingMoveLevel,
  ceilingOrderLevel,
  ceilingDeleteLevel,
  ceilingSetEdge,
  ceilingSetWallEdge,
  ceilingCreateSheet,
  ...CEILING_FIXTURE_COMMANDS,
  ceilingTypeCreate,
  ceilingTypeUpdate,
  ceilingTypeDuplicate,
  ceilingTypeDelete,
  ceilingTypePurgeUnused,
  edgeTypeCreate,
  edgeTypeUpdate,
  edgeTypeDuplicate,
  edgeTypeDelete,
  edgeTypePurgeUnused,
];
