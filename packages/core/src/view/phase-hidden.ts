// Co filtr rekonstrukce pohledu skrývá (rozhodnutí 6: pravidla fáze jsou data – podmínka na stav a „nezobrazit“).
// Kóta ke skrytému prvku se nekreslí (zkušební stavby 4-8, Revit): ve výkresu bourání by kóty nových stěn visely
// ve vzduchu. Skrytí vrstvou nebo stylem kóty nechává, ty řídí jejich skupina anotací (základ 28).
import type { Dimension, DimRef } from '../dimension/types.ts';
import { recordOf } from '../group/content.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { phaseFilterOf } from './effective.ts';
import type { GraphicView } from './types.ts';

/** Stavy, které fáze pohledu nekreslí; bez fáze žádné. */
export function phaseHiddenStatuses(model: Model, view: GraphicView): string[] {
  const { rules, overrideCombinations } = model.display;
  const ids = overrideCombinations[phaseFilterOf(model.display, view) ?? '']?.ruleIds ?? [];
  return ids.flatMap((id) => {
    const r = rules[id];
    const [only, ...rest] = r?.conditions ?? [];
    if (!r || r.disabled || r.effect.visible !== false || !only || rest.length) return [];
    return only.property === 'status' && only.op === 'eq' ? [String(only.value)] : [];
  });
}

const refIds = (r: DimRef): readonly (Id | undefined)[] =>
  'outline' in r ? [r.ownerId] : [r.wallId, r.openingId];

const dimensionIds = (d: Dimension): readonly (Id | undefined)[] =>
  d.kind === 'linear' ? d.refs.flatMap(refIds) : d.kind === 'length' ? refIds(d.ref) : d.wallIds;

/** Odkazuje kóta na prvek, který fáze pohledu nekreslí? */
export function dimensionPhaseHidden(model: Model, view: GraphicView, d: Dimension): boolean {
  const hidden = phaseHiddenStatuses(model, view);
  if (!hidden.length) return false;
  return dimensionIds(d).some((id) => {
    const el = id && (recordOf(model, id) ?? model.footings?.[id]);
    const status = el && (el as { status?: string }).status;
    return !!status && hidden.includes(status);
  });
}
