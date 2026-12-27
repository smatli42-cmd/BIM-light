// Kóty pohledu na strop jdou za podhledem (P6): chybějící se založí, přebytečné zmizí. Kóta, kterou uživatel smazal, se
// nevrátí, a kterou posunul, zůstane, kde je.
import { isOutlineRef, type LinearDimension } from '../dimension/types.ts';
import type { Id, IdGenerator } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { putDimensions, putView, removeDimensions } from '../model/update.ts';
import type { View } from '../view/types.ts';
import { autoDim, dimPlaces, sameSpot, type DimPlace } from './plan-dims.ts';
import { pairKey } from './plan-pairs.ts';

const linear = (m: Model, storeyId: Id): [string, LinearDimension][] =>
  Object.values(m.dimensions).flatMap((d) => {
    const key = d.storeyId === storeyId ? pairKey(d) : null;
    return key && d.kind === 'linear' ? [[key, d] as [string, LinearDimension]] : [];
  });

/** Kóta leží, kam ji před změnou položil program, a příkaz s ní nehnul. */
function untouched(b: Model, viewId: Id, key: string, d: LinearDimension): boolean {
  const [view, was] = [b.views[viewId], b.dimensions[d.id]];
  const place = view && dimPlaces(b, view).get(key);
  if (!place || was?.kind !== 'linear' || !sameSpot(was, d)) return false;
  return sameSpot(was, autoDim(b, view, place, d.id, was));
}

/** Nová kóta, nebo stará na novém místě; null = beze změny. */
function dimFor(
  b: Model | null,
  m: Model,
  view: View,
  p: DimPlace,
  old: LinearDimension | undefined,
  id: IdGenerator,
) {
  if (!old) return autoDim(m, view, p, id());
  if (old.generatorId !== view.id || !b || !untouched(b, view.id, p.pair.key, old)) return null;
  const next = autoDim(m, view, p, old.id, old);
  return sameSpot(next, old) ? null : next;
}

/** Srovná kóty pohledu `viewId`; `b` = model před příkazem (null = první založení). */
export function followPlanDims(b: Model | null, m: Model, viewId: Id, newId: IdGenerator): Model {
  const view = m.views[viewId];
  const state = view?.ceilingSheet;
  if (!view || !state) return m;
  const places = dimPlaces(m, view);
  const have = new Map(linear(m, view.storeyId));
  const known = new Set(state.dims);
  const put: LinearDimension[] = [];
  for (const [key, p] of places) {
    const old = have.get(key);
    if (!old && known.has(key)) continue;
    const d = dimFor(b, m, view, p, old, newId);
    if (d) put.push(d);
    known.add(key);
  }
  const stale = [...have].filter(
    ([key, d]) => !places.has(key) && d.generatorId === view.id && !d.locked && d.textOverride === null,
  );
  for (const [key] of stale) known.delete(key);
  const dims = [...known];
  const same = dims.length === state.dims.length && dims.every((k, i) => k === state.dims[i]);
  const bare = stale.length ? removeDimensions(m, stale.map(([, d]) => d.id)) : m; // prettier-ignore
  const drawn = put.length ? putDimensions(bare, put) : bare;
  return same ? drawn : putView(drawn, { ...view, ceilingSheet: { ...state, dims } });
}

/** Kóty podhledu, které na podlaží pohledu založil výkres; dva pohledy téhož podlaží je mají společné. */
export function sheetDims(m: Model, viewId: Id): LinearDimension[] {
  const storeyId = m.views[viewId]?.storeyId;
  return Object.values(m.dimensions).filter(
    (d): d is LinearDimension =>
      d.kind === 'linear' &&
      d.storeyId === storeyId &&
      !!m.views[d.generatorId ?? ''] &&
      isOutlineRef(d.refs[0]) &&
      d.refs[0].outline === 'ceiling',
  );
}
