// Pomocná čára přesunu, kopie a pole (pravidla-interakce: přesun a kopie 1): polární sledování po 15°,
// rovnoběžně / kolmo k hranám prvků podlaží a úchyty vybraných prvků jako body přichycení (i originál).
import {
  selectionGrips,
  snapEdgeDirs,
  snapGeometry,
  snapOutlines,
  type Id,
  type Model,
  type SelectionIds,
  type SnapOptions,
  type Vec2,
} from '@bim-light/core';

export const POLAR_STEP = 15;

let cache: { model: Model; storeyId: Id; sel: SelectionIds; dirs: number[]; points: Vec2[] } | null = null;

export function polarSnap(model: Model, storeyId: Id, sel: SelectionIds): Partial<SnapOptions> {
  if (!cache || cache.model !== model || cache.storeyId !== storeyId || cache.sel !== sel) {
    const dirs = snapEdgeDirs(snapGeometry(model, storeyId), snapOutlines(model, storeyId));
    const points = selectionGrips(model, sel).map((g) => ({ x: g.point.x, y: g.point.y }));
    cache = { model, storeyId, sel, dirs, points };
  }
  return { angleStep: POLAR_STEP, edgeDirs: cache.dirs, points: cache.points };
}
