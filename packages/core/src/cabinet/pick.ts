// Výběr skříně v půdorysu (pravidla-interakce: Výběr): klik dovnitř obrysu skříně (obálka dílců). Jen skříně
// podlaží pohledu, hlavní model, viditelná a nezamčená vrstva Nábytek.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { subjectState } from '../view/effective.ts';
import { viewShows } from '../view/hidden.ts';
import type { View } from '../view/types.ts';
import { allCabinets } from './draw-view.ts';
import { boxOutline, cabinetBox, cabinetFrame } from './frame.ts';
import type { Cabinet } from './types.ts';

/** Obrys skříně v půdorysu (obálka všech dílců). */
export const cabinetFootprint = (model: Model, c: Cabinet): Vec2[] =>
  boxOutline(cabinetFrame(model, c), cabinetBox(c));

export function cabinetsAt(model: Model, view: View, p: Vec2): Id[] {
  const st = subjectState(model.display, view, { kind: 'cabinet', category: 'furniture' });
  if (!st.visible || st.locked) return [];
  return allCabinets(model)
    .filter(
      (c) =>
        c.storeyId === view.storeyId &&
        c.variant.kind === 'main' &&
        viewShows(model, view, c.id) &&
        pointInPolygon(p, cabinetFootprint(model, c)),
    )
    .map((c) => c.id);
}
