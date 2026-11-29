// Příkazy trámů krovu (rozhodnutí 11, S4a) pro registr jádra.
import { selectionCopyArray } from '../edit/copy-array.ts';
import { selectionCopy, selectionMove } from '../edit/move-copy.ts';
import { selectionTransform } from '../edit/transform.ts';
import { beamCreate } from './create.ts';
import { beamInSection } from './in-section.ts';
import { beamTrimmer } from './trimmer.ts';
import { beamOnWall, beamPost, beamRafterAt } from './place.ts';
import { beamBrace, beamCollarPair } from './members.ts';
import { beamSetBrace, beamSetCollar } from './member-edit.ts';
import { beamCutToRoof, beamJoinCorner, beamTrimToElement } from './join.ts';
import { beamMove, beamMoveEnd, beamUpdate } from './edit.ts';
import { beamTypeCreate, beamTypeDelete, beamTypeDuplicate, beamTypeUpdate } from './types.ts';

export const BEAM_COMMANDS = [
  beamCreate,
  beamUpdate,
  beamMove,
  beamMoveEnd,
  beamCutToRoof,
  beamOnWall,
  beamPost,
  beamBrace,
  beamCollarPair,
  beamSetBrace,
  beamSetCollar,
  beamTrimmer,
  beamInSection,
  beamRafterAt,
  beamTrimToElement,
  beamJoinCorner,
  beamTypeCreate,
  beamTypeUpdate,
  beamTypeDuplicate,
  beamTypeDelete,
  selectionMove,
  selectionCopy,
  selectionCopyArray,
  selectionTransform,
] as const;
