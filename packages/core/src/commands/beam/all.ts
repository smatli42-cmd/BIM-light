// Příkazy trámů krovu (rozhodnutí 11, S4a) pro registr jádra.
import { selectionCopyArray } from '../edit/copy-array.ts';
import { beamCreate } from './create.ts';
import { beamMove, beamMoveEnd, beamUpdate } from './edit.ts';
import { beamTypeCreate, beamTypeDelete, beamTypeDuplicate, beamTypeUpdate } from './types.ts';

export const BEAM_COMMANDS = [
  beamCreate,
  beamUpdate,
  beamMove,
  beamMoveEnd,
  beamTypeCreate,
  beamTypeUpdate,
  beamTypeDuplicate,
  beamTypeDelete,
  selectionCopyArray,
] as const;
