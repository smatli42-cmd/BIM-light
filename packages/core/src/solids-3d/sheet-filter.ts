// Které povrchy místností 3D pohled ukáže: jen na zobrazených stěnách, zvolených podlažích a ve výběru.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { viewShows } from '../view/hidden.ts';
import type { View3d } from '../view-3d/types.ts';
import { shownModel } from './scene-shown.ts';
import type { SheetFilter } from './surface-sheets.ts';

/** Filtr povrchů 3D pohledu: zobrazené stěny, podlaží, výběr F4 nebo izolace. */
export function sheetFilter(model: Model, view: View3d, only: ReadonlySet<Id> | null): SheetFilter {
  const t = view.temporary;
  const walls = new Set(
    shownModel(model, view)
      .walls.filter((w) => viewShows(model, view, w.id))
      .map((w) => w.id),
  );
  const storeys = view.storeyIds ? new Set(view.storeyIds) : null;
  const isolated = t?.mode === 'isolate' ? new Set(t.elementIds) : null;
  return { walls, storeys, only: only ?? isolated };
}
