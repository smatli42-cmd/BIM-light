// Všechny příkazy řezů a pohledů pohromadě (registr jádra je přidá najednou).
import { sectionDimSetValue } from '../section-dim/set-value.ts';
import { elevationCreate } from './elevation.ts';
import { sectionDuplicate } from './duplicate.ts';
import { sectionSetMark, sectionSetPurpose } from './purpose.ts';
import { sectionSetStoreyLevelExtent } from './storey-level-extent.ts';
import { sectionCreate, sectionDelete, sectionMove, sectionRename, sectionUpdate } from './section.ts';
import { sectionPresetCreate, sectionPresetDelete, sectionPresetUpdate } from './preset.ts';
import { levelDimCreate, levelDimDelete, levelDimMove, levelDimUpdate } from '../level-dim/level-dim.ts';
import { styleSetLevelMarkFill } from '../level-dim/style.ts';
import { levelDimOpenings } from '../level-dim/openings.ts';
import { levelDimTerrain } from '../level-dim/terrain.ts';
import { styleSetTerrainLabels } from '../level-dim/terrain-style.ts';
import { sectionDimCreate, sectionDimUpdate } from '../section-dim/section-dim.ts';
import { COMPOSITION_TAG_COMMANDS } from '../composition-tag/composition-tag.ts';
import { planLevelDimCreate, planLevelDimMove, planLevelDimUpdate } from '../level-dim/plan.ts';

export const SECTION_COMMANDS = [
  sectionCreate,
  sectionUpdate,
  sectionMove,
  sectionRename,
  sectionDelete,
  sectionDuplicate,
  sectionSetPurpose,
  sectionSetMark,
  sectionSetStoreyLevelExtent,
  elevationCreate,
  sectionPresetCreate,
  sectionPresetUpdate,
  sectionPresetDelete,
  levelDimCreate,
  levelDimMove,
  levelDimUpdate,
  levelDimDelete,
  styleSetLevelMarkFill,
  levelDimOpenings,
  levelDimTerrain,
  planLevelDimCreate,
  planLevelDimMove,
  planLevelDimUpdate,
  styleSetTerrainLabels,
  sectionDimCreate,
  sectionDimSetValue,
  sectionDimUpdate,
  ...COMPOSITION_TAG_COMMANDS,
] as const;
