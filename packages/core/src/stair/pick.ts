// Výběr schodiště v půdorysu (pravidla-interakce: Výběr): klik do nášlapu nebo podesty. Jen schodiště
// kreslená v pohledu (podlaží nástupu i podlaží nad), hlavní model, viditelná a nezamčená vrstva.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { categoryState } from '../view/effective.ts';
import { viewShows } from '../view/hidden.ts';
import type { View } from '../view/types.ts';
import { stairCutIn } from './draw-view.ts';
import { allStairs, stairGeometry } from './geometry.ts';

export function stairsAt(model: Model, view: View, p: Vec2): Id[] {
  const st = categoryState(model.display, view, 'stair');
  if (!st.visible || st.locked) return [];
  return allStairs(model)
    .filter((s) => {
      if (s.variant.kind !== 'main' || !viewShows(model, view, s.id)) return false;
      const g = stairGeometry(model, s);
      if (typeof g === 'string' || stairCutIn(model, s, view, g.bottom, g.top) === undefined) return false;
      const parts = [...g.layout.treads.map((t) => t.outline), ...g.layout.landings.map((l) => l.outline)];
      return parts.some((o) => pointInPolygon(p, o));
    })
    .map((s) => s.id);
}
