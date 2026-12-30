// Příkazy podhledů (návrh podhledů, etapy P1 až P4).
import { ceilingSetAttic } from './attic.ts';
import { ceilingCompose } from './compose.ts';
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
import { OWN_PRESET_COMMANDS } from './own-preset.ts';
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
  ceilingCompose,
  ceilingCreateIsland,
  ceilingUpdateIsland,
  ceilingUpdate,
  ceilingSetAttic,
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
  ...OWN_PRESET_COMMANDS,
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
