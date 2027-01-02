// Co filtr rekonstrukce pohledu skrývá (rozhodnutí 6: pravidla fáze jsou data – podmínka na stav a „nezobrazit“).
// Kóta ke skrytému prvku se nekreslí (ref-shown.ts).
import type { Model, Status } from '../model/types.ts';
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

/**
 * Stav nového prvku podle fáze pohledu (návrhy 12-30 B3): fáze, která nové skrývá a bourané nijak neřeší, je
 * stávající stav (zaměření). V bouracích pracích se skrývají nové také, nový prvek v nich ale zůstává nový.
 */
export function newStatusIn(model: Model, view: GraphicView): Status {
  if (!phaseHiddenStatuses(model, view).includes('new')) return 'new';
  const { rules, overrideCombinations } = model.display;
  const ids = overrideCombinations[phaseFilterOf(model.display, view) ?? '']?.ruleIds ?? [];
  const demolished = ids.some((id) =>
    rules[id]?.conditions.some((c) => c.property === 'status' && c.value === 'demolished'),
  );
  return demolished ? 'new' : 'existing';
}
