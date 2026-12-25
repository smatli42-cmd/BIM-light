// Výběr základu v půdorysu základů (pravidla-interakce: Výběr): plocha kterékoli části, horní první.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { isSelectable } from '../view/selectable.ts';
import type { View } from '../view/types.ts';
import { foundation, solvedFooting } from './foundation.ts';

/** Obrysy základu v půdorysu (všechny výšky) – výběr rámečkem a zvýraznění. */
export const footingOutlines = (m: Model, id: Id): Vec2[][] =>
  (solvedFooting(m, id)?.bodies ?? []).flatMap((b) =>
    [...b.shape, ...(b.top ?? [])].map((p) => [...p.outer]),
  );

export function footingsAt(m: Model, view: View, p: Vec2): Id[] {
  if (view.kind !== 'foundation') return [];
  return foundation(m)
    .filter((s) => isSelectable(m, view, s.footing.id))
    .filter((s) =>
      s.bodies.some((b) =>
        [...b.shape, ...(b.top ?? [])].some(
          (x) => pointInPolygon(p, x.outer) && !x.holes.some((h) => pointInPolygon(p, h)),
        ),
      ),
    )
    .map((s) => s.footing.id);
}
