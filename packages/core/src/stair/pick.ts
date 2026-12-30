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
import type { Stair } from './types.ts';

/** Plochy schodiště v půdorysu (nášlapy a podesty): klik, výběr rámečkem i zvýraznění výběru berou tytéž. */
export function stairPlanLoops(model: Model, stair: Stair): (readonly Vec2[])[] {
  const g = stairGeometry(model, stair);
  if (typeof g === 'string') return [];
  return [...g.layout.treads.map((t) => t.outline), ...g.layout.landings.map((l) => l.outline)];
}

/** Prvky podlaží pohledu před prvky zespodu: nad sebou leží ve stejném místě a klik má vzít ten zdejší. */
export const ownStoreyFirst = <T extends { readonly storeyId: Id }>(view: View, items: readonly T[]): T[] => [
  ...items.filter((it) => it.storeyId === view.storeyId),
  ...items.filter((it) => it.storeyId !== view.storeyId),
];

export function stairsAt(model: Model, view: View, p: Vec2): Id[] {
  const st = categoryState(model.display, view, 'stair');
  if (!st.visible || st.locked) return [];
  return ownStoreyFirst(view, allStairs(model))
    .filter((s) => {
      if (s.variant.kind !== 'main' || !viewShows(model, view, s.id)) return false;
      const g = stairGeometry(model, s);
      if (typeof g === 'string' || stairCutIn(model, s, view, g.bottom, g.top) === undefined) return false;
      return stairPlanLoops(model, s).some((o) => pointInPolygon(p, o));
    })
    .map((s) => s.id);
}
