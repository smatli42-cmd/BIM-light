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
import { roofMoveEdge, roofMoveVertex, roofSetOutline } from './outline.ts';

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
] as const;
