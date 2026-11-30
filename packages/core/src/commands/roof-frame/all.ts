// Příkazy generátoru krovu (rozhodnutí 11, S4b) pro registr jádra.
import { roofFrameCreate } from './create.ts';
import { roofFrameLock, roofFrameMoveTruss } from './existing.ts';
import { roofFrameDrawings } from './drawings.ts';
import { beamRestoreGenerator, roofFrameDelete, roofFrameUpdate } from './edit.ts';

export const ROOF_FRAME_COMMANDS = [
  roofFrameCreate,
  roofFrameUpdate,
  roofFrameDelete,
  beamRestoreGenerator,
  roofFrameLock,
  roofFrameMoveTruss,
  roofFrameDrawings,
] as const;
