// Příkazy střech (rozhodnutí 11, S1 a S2) pro registr jádra.
import { roofCreate } from './create.ts';
import { roofMove, roofSetEdge, roofUpdate } from './edit.ts';
import { roofSetStorey } from './storey.ts';
import {
  roofTypeAddLayer,
  roofTypeDelete,
  roofTypeDuplicate,
  roofTypeMoveLayer,
  roofTypeRemoveLayer,
  roofTypeUpdate,
  roofTypeUpdateLayer,
} from './type.ts';
import { roofTypeCreate } from '../type-library/create.ts';
import { roofTypePurgeUnused } from '../type-library/purge.ts';
import { roofMoveEdge, roofMoveVertex, roofSetOutline } from './outline.ts';
import { DORMER_COMMANDS } from '../dormer/all.ts';
import { roofTypeSetLayerOverhang, roofTypeSetOverhang } from './overhang.ts';
import { roofTypeSetEdgeProfiles } from './edge-profiles.ts';

export const ROOF_COMMANDS = [
  roofCreate,
  roofSetEdge,
  roofUpdate,
  roofMove,
  roofSetStorey,
  roofMoveVertex,
  roofMoveEdge,
  roofSetOutline,
  roofTypeDuplicate,
  roofTypeUpdate,
  roofTypeDelete,
  roofTypeAddLayer,
  roofTypeRemoveLayer,
  roofTypeMoveLayer,
  roofTypeUpdateLayer,
  roofTypeCreate,
  roofTypePurgeUnused,
  roofTypeSetOverhang,
  roofTypeSetLayerOverhang,
  roofTypeSetEdgeProfiles,
  ...DORMER_COMMANDS,
] as const;
