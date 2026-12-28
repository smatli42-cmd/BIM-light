// Výběr předmětu v půdorysu (pravidla-interakce: Výběr): klik dovnitř obrysu kusu. Jen předměty podlaží
// pohledu, hlavní model, viditelná a nezamčená vrstva Nábytek.
import { dist, nearestOnPath, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { subjectState } from '../view/effective.ts';
import { viewShows } from '../view/hidden.ts';
import type { View } from '../view/types.ts';
import { allItems } from './draw-view.ts';
import { itemOutline } from './frame.ts';

/** Bod do `tol` od hrany obrysu. */
const onEdge = (p: Vec2, ring: readonly Vec2[], tol: number) =>
  ring.some(
    (start, i) =>
      nearestOnPath({ kind: 'line', start, end: ring[(i + 1) % ring.length] as Vec2 }, p).distance <= tol,
  );

/** Předměty pod bodem; s `tol` i ty, od jejichž hrany je bod do `tol` mm. */
export function itemsAt(model: Model, view: View, p: Vec2, tol = 0): Id[] {
  const st = subjectState(model.display, view, { kind: 'item', category: 'furniture' });
  if (!st.visible || st.locked) return [];
  return allItems(model)
    .filter((it) => {
      if (it.storeyId !== view.storeyId || it.variant.kind !== 'main' || !viewShows(model, view, it.id))
        return false;
      const ring = itemOutline(model, it);
      return pointInPolygon(p, ring) || (tol > 0 && onEdge(p, ring, tol));
    })
    .map((it) => it.id);
}

/** Kus užší než `tol` (sklo zástěny): dovnitř obrysu se myší trefit nedá. */
export function isThin(model: Model, id: Id, tol: number): boolean {
  const [a, b, c] = model.items[id] ? itemOutline(model, model.items[id]) : [];
  return !!a && !!b && !!c && Math.min(dist(a, b), dist(b, c)) < tol;
}
