// Smazání členů skupiny všech druhů (prvky i s otvory a kótami, otvory, místnosti, kóty, elektro, schodiště
// i s jejich zábradlím a otvorem ve stropě – revize 08-1).
import { followCabinetAnnotations } from '../cabinet/follow-annotations.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { dropRoomDims } from '../fixture/dim-plan.ts';
import { omitIds, removeDimensions, removeRooms, removeSlabOpenings } from '../model/update.ts';
import { deleteElements, deleteOpenings } from '../rules/delete.ts';
import { pruneStairAnnotations } from '../stair/follow-annotations.ts';
import { idsByKind } from './members.ts';
import { deleteStairs } from './stairs.ts';

export function deleteMembers(model: Model, ids: readonly Id[]): Model {
  const k = idsByKind(model, ids);
  let m = deleteOpenings(model, k.opening);
  m = removeSlabOpenings(
    removeDimensions(removeRooms(dropRoomDims(m, k.room), k.room), k.dimension),
    k.slabOpening,
  );
  m = { ...m, railings: omitIds(m.railings, k.railing) };
  m = deleteStairs(deleteElements(m, [...k.wall, ...k.slab, ...k.roof, ...k.beam]), k.stair);
  const out: Model = {
    ...m,
    electroElements: omitIds(m.electroElements, k.electro),
    cabinets: omitIds(m.cabinets, k.cabinet),
    worktops: omitIds(m.worktops, k.worktop),
    items: omitIds(m.items, k.item),
    planLevelDims: omitIds(m.planLevelDims, k.levelDim),
    levelDims: omitIds(m.levelDims, k.levelDim),
    sectionDims: omitIds(m.sectionDims, k.levelDim),
    compositionTags: omitIds(m.compositionTags, k.levelDim),
  };
  // Kóty k dílcům smazaných skříní a ke smazaným schodištím, i když do skupiny nepatří (RD-66, RD-67).
  const m2 = followCabinetAnnotations(model, out);
  return k.stair.length ? pruneStairAnnotations(m2) : m2;
}
