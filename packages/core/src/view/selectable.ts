// Jde prvek v půdorysu vybrat? Jedna odpověď pro všechny druhy z registru (revize 34-2): tabulka základu 7
// (`selectable`), prvek leží v pohledu, není skrytý a jeho vrstva (kategorie, u anotací skupina anotací) je
// viditelná a nezamčená. Dřív funkce znala jen stěny, desky, střechy, trámy, místnosti, otvory a kóty.
import { drawnFixture } from '../ceiling-fixture/draw-plan.ts';
import { CEILING_SUBJECT } from '../ceiling/facts.ts';
import { isCeilingDimension, isFootingDimension } from '../dimension/types.ts';
import { isFootingLabel } from '../footing/label-place.ts';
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
 * Půdorys základů ukáže jen základy svého podlaží, kóty na nich a značky řezů; základ zase jinde vidět není
 * (návrh základů 3.10, katalog 2.7).
 */
function inFoundationPlan(model: Model, view: View, it: ModelItem): boolean {
  if (view.kind !== 'foundation') return false;
  if (it.kind === 'section') return sectionOnStorey(model, it.record, view.storeyId);
  // Z 2D kresby podlaží tu jsou jen popisky základů (Popsat základy).
  if (it.kind === 'draft') return isFootingLabel(it.record) && itemStorey(model, it) === view.storeyId;
  return (it.kind === 'footing' || it.kind === 'dimension') && it.record.storeyId === view.storeyId;
}

/** Pohled na strop ukáže podhledy, stěny s otvory, kóty, 2D kresbu a značky řezů (návrh podhledů, kap. 5). */
const ON_CEILING: ReadonlySet<ModelItem['kind']> = new Set([
  'ceiling',
  'beamBox',
  'wall',
  'opening',
  'dimension',
  'draft',
  'section',
]);

/** Zařízení v podhledu (podhledy P7): elektro prvek, který se kreslí s podhledem. */
const inCeiling = (it: ModelItem): boolean => it.kind === 'electro' && !!it.record.inCeiling;

/**
 * Kreslí se prvek v půdorysu pohledu? Běžně prvek svého podlaží; schodiště a zábradlí i na podlaží nad
 * nástupem (kreslí se, kde je řeže rovina řezu), značka řezu na každém podlaží, které řez protíná.
 */
export function inPlanView(model: Model, view: View, it: ModelItem): boolean {
  // Situace ukazuje stavbu jako jeden obrys: prvky se v ní nevybírají, parcely a čísla má vlastní výběr.
  if (view.kind === 'site') return false;
  if (it.kind === 'dimension' && isFootingDimension(it.record) !== (view.kind === 'foundation')) return false;
  if (it.kind === 'dimension' && isCeilingDimension(it.record) && view.kind !== 'ceiling') return false;
  if (it.kind === 'footing' || view.kind === 'foundation') return inFoundationPlan(model, view, it);
  if (it.kind === 'draft' && isFootingLabel(it.record)) return false;
  if (view.kind === 'ceiling' && !ON_CEILING.has(it.kind) && !inCeiling(it)) return false;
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
  if (it.kind === 'electro' && it.record.inCeiling) {
    if (drawnFixture(model, view, id)) return !subjectState(model.display, view, CEILING_SUBJECT).locked;
    // Nenakreslené jde vybrat jen podle značky elektra; pohled na strop ji nemá, výustka a dvířka nikde.
    if (view.kind === 'ceiling' || model.electroTypes[it.record.typeId]?.family === 'ceiling') return false;
  }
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
