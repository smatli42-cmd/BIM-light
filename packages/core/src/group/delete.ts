// Smazání členů skupiny všech druhů (prvky i s otvory a kótami, otvory, místnosti, kóty, elektro).
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { omitIds, removeDimensions, removeRooms, removeSlabOpenings } from '../model/update.ts';
import { deleteElements, deleteOpenings } from '../rules/delete.ts';
import { idsByKind } from './members.ts';

export function deleteMembers(model: Model, ids: readonly Id[]): Model {
  const k = idsByKind(model, ids);
  let m = deleteOpenings(model, k.opening);
  m = removeSlabOpenings(removeDimensions(removeRooms(m, k.room), k.dimension), k.slabOpening);
  m = deleteElements(m, [...k.wall, ...k.slab, ...k.roof, ...k.beam]);
  return {
    ...m,
    electroElements: omitIds(m.electroElements, k.electro),
    planLevelDims: omitIds(m.planLevelDims, k.levelDim),
    levelDims: omitIds(m.levelDims, k.levelDim),
    sectionDims: omitIds(m.sectionDims, k.levelDim),
    compositionTags: omitIds(m.compositionTags, k.levelDim),
  };
}
