// Jde prvek v půdorysu vybrat? Jedna odpověď pro všechny druhy z registru (revize 34-2): tabulka základu 7
// (`selectable`), prvek leží v pohledu, není skrytý a jeho vrstva (kategorie, u anotací skupina anotací) je
// viditelná a nezamčená. Dřív funkce znala jen stěny, desky, střechy, trámy, místnosti, otvory a kóty.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { railingCutIn } from '../railing/draw-view.ts';
import { rulesFor } from '../rules/cross-rules.ts';
import { itemOf, itemStorey, type ModelItem } from '../rules/items.ts';
import { sectionOnStorey } from '../section/mark.ts';
import { stairCutIn } from '../stair/draw-view.ts';
import { stairGeometry } from '../stair/geometry.ts';
import { annotationState, subjectState } from './effective.ts';
import { itemSubject } from './item-layer.ts';
import { viewShows } from './hidden.ts';
import type { View } from './types.ts';

/**
 * Kreslí se prvek v půdorysu pohledu? Běžně prvek svého podlaží; schodiště a zábradlí i na podlaží nad
 * nástupem (kreslí se, kde je řeže rovina řezu), značka řezu na každém podlaží, které řez protíná.
 */
export function inPlanView(model: Model, view: View, it: ModelItem): boolean {
  if (it.kind === 'stair') {
    const g = stairGeometry(model, it.record);
    return typeof g !== 'string' && stairCutIn(model, it.record, view, g.bottom, g.top) !== undefined;
  }
  if (it.kind === 'railing') return railingCutIn(model, it.record, view) !== undefined;
  if (it.kind === 'section') return sectionOnStorey(model, it.record, view.storeyId);
  return itemStorey(model, it) === view.storeyId;
}

/** Jde prvek nebo anotace v pohledu vybrat? Zamčená nebo skrytá vrstva = ne. */
export function isSelectable(model: Model, view: View, id: Id): boolean {
  if (!viewShows(model, view, id)) return false;
  const it = itemOf(model, id);
  if (!it) return false;
  const r = rulesFor(it.kind);
  if (!r.selectable || !r.category || !inPlanView(model, view, it)) return false;
  const subject = itemSubject(model, it);
  const s = r.annotation
    ? annotationState(
        model.display,
        view,
        subject,
        (it.record as { annotationLayerId: Id }).annotationLayerId,
      )
    : subjectState(model.display, view, subject);
  return s.visible && !s.locked;
}
