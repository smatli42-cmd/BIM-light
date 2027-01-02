// Kreslí pohled prvek, na který kóta odkazuje? Kóta ke skrytému prvku se nekreslí a po odkrytí se vrátí (Revit; zkouška
// novinek 2. 1. 2027) – stejně v půdorysu, řezu, pohledu i na výkresu. Rozhoduje skrytí v pohledu a v sadě, dočasné
// skrytí, vrstva kategorie a fáze; u otvoru i jeho hostitel. Volná 2D kresba má navíc skupinu anotací.
import type { Dimension, DimRef } from '../dimension/types.ts';
import { recordOf } from '../group/content.ts';
import type { Id } from '../ids/index.ts';
import type { LevelRef } from '../level-dim/types.ts';
import type { Model } from '../model/types.ts';
import { rulesFor } from '../rules/cross-rules.ts';
import { itemOf } from '../rules/items.ts';
import type { SectionDimRef } from '../section-dim/types.ts';
import { annotationState, subjectState } from './effective.ts';
import { viewShows, type ViewVisibility } from './hidden.ts';
import { itemSubject } from './item-layer.ts';
import { phaseHiddenStatuses } from './phase-hidden.ts';
import { tempOwners } from './temporary.ts';
import type { GraphicView } from './types.ts';

type AnyView = GraphicView & ViewVisibility;

/** Kreslí se druh prvku podle své vrstvy? Značky a řezy, na které kóta jen navazuje, nerozhodují. */
function layerShows(m: Model, view: GraphicView, id: Id): boolean {
  const it = itemOf(m, id);
  if (!it) return true;
  const subject = itemSubject(m, it);
  if (!rulesFor(it.kind).annotation) return subjectState(m.display, view, subject).visible;
  return (
    it.kind !== 'draft' || annotationState(m.display, view, subject, it.record.annotationLayerId).visible
  );
}

/** Ukáže pohled prvek `id`? Neznámé id (podlaží) = ano. */
export function refShown(m: Model, view: AnyView, id: Id): boolean {
  if (!viewShows(m, view, id)) return false;
  const phase = phaseHiddenStatuses(m, view);
  return tempOwners(m, id).every((own) => {
    const { status } = (recordOf(m, own) ?? m.footings?.[own] ?? {}) as { status?: string };
    return !(status && phase.includes(status)) && layerShows(m, view, own);
  });
}

const planRefIds = (r: DimRef): readonly (Id | undefined)[] =>
  'outline' in r ? [r.ownerId] : [r.wallId, r.openingId];

/** Prvky, na které odkazuje kóta půdorysu. */
const dimensionIds = (d: Dimension): readonly (Id | undefined)[] =>
  d.kind === 'linear' ? d.refs.flatMap(planRefIds) : d.kind === 'length' ? planRefIds(d.ref) : d.wallIds;

export const dimensionRefsShown = (m: Model, view: AnyView, d: Dimension): boolean =>
  dimensionIds(d).every((id) => !id || refShown(m, view, id));

/** Prvek, na který odkazuje kóta v řezu; null = úroveň, terén nebo místo bez prvku. */
export function sectionRefId(r: LevelRef | SectionDimRef): Id | null {
  if ('elementId' in r) return r.elementId;
  if ('openingId' in r) return r.openingId;
  if ('stairId' in r) return r.stairId;
  if ('ceilingId' in r) return r.ceilingId;
  if ('cabinetId' in r) return r.cabinetId;
  return 'draftId' in r ? r.draftId : null;
}

export function sectionRefShown(m: Model, view: AnyView, r: LevelRef | SectionDimRef): boolean {
  const id = sectionRefId(r);
  return id === null || refShown(m, view, id);
}
