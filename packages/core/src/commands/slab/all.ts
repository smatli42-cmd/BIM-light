// Příkazy desek a otvorů v deskách (D1–D4) pro registr jádra.
import { outlineSetDistance } from './distance.ts';
import { slabCreate } from './create.ts';
import { slabMove, slabMoveVertex, slabSetOutline, slabUpdate } from './edit.ts';
import { slabJoinRoof, slabUnjoinRoof } from './roof-join.ts';
import { slabLinkRoom, slabLinkWalls, slabRestoreLink, slabUnlink } from './link.ts';
import { slabLinkByContact, slabSetEdgeLink } from './edge-link.ts';
import { slabTypeCreate } from '../type-library/create.ts';
import { slabTypePurgeUnused } from '../type-library/purge.ts';
import { slabTypeDelete, slabTypeDuplicate, slabTypeUpdate } from './type.ts';
import {
  slabTypeAddLayer,
  slabTypeMoveLayer,
  slabTypeRemoveLayer,
  slabTypeUpdateLayer,
} from './type-layers.ts';
import { slabOpeningCreate } from '../slab-opening/create.ts';
import { slabOpeningMove, slabOpeningMoveVertex, slabOpeningSetOutline } from '../slab-opening/edit.ts';

export const SLAB_COMMANDS = [
  slabCreate,
  slabUpdate,
  slabSetOutline,
  slabMoveVertex,
  slabMove,
  slabLinkRoom,
  slabLinkWalls,
  slabUnlink,
  slabRestoreLink,
  slabLinkByContact,
  slabSetEdgeLink,
  slabJoinRoof,
  slabUnjoinRoof,
  slabOpeningCreate,
  slabOpeningSetOutline,
  slabOpeningMoveVertex,
  slabOpeningMove,
  outlineSetDistance,
  slabTypeDuplicate,
  slabTypeUpdate,
  slabTypeDelete,
  slabTypeCreate,
  slabTypePurgeUnused,
  slabTypeAddLayer,
  slabTypeRemoveLayer,
  slabTypeMoveLayer,
  slabTypeUpdateLayer,
] as const;
