// Výběr předmětu v půdorysu (pravidla-interakce: Výběr): klik dovnitř obrysu kusu. Jen předměty podlaží
// pohledu, hlavní model, viditelná a nezamčená vrstva Nábytek.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { subjectState } from '../view/effective.ts';
import { viewShows } from '../view/hidden.ts';
import type { View } from '../view/types.ts';
import { allItems } from './draw-view.ts';
import { itemOutline } from './frame.ts';

export function itemsAt(model: Model, view: View, p: Vec2): Id[] {
  const st = subjectState(model.display, view, { kind: 'item', category: 'furniture' });
  if (!st.visible || st.locked) return [];
  return allItems(model)
    .filter(
      (it) =>
        it.storeyId === view.storeyId &&
        it.variant.kind === 'main' &&
        viewShows(model, view, it.id) &&
        pointInPolygon(p, itemOutline(model, it)),
    )
    .map((it) => it.id);
}
