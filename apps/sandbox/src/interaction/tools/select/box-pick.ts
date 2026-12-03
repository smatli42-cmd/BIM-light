// Co vybere rámeček a Ctrl+A v aktivním půdorysu (revize 52-1, 50-5): výsledek jádra `boxSelect` pro všechny
// druhy z registru – stejný jako dotaz selection.box pro AI. Rozhraní jen vynechá druhy, které vybrat neumí.
import { boxSelect, selectAll, type Rect } from '@bim-light/core';
import { uiPick, type PickIds } from '../../../session/selection.ts';
import type { Session } from '../../../session/session.ts';

/** `rect` null = celý pohled (Ctrl+A); `crossing` = zprava doleva, stačí dotyk. */
export function boxPick(s: Session, rect: Rect | null, crossing: boolean): PickIds {
  const got = rect
    ? boxSelect(s.model, s.view, rect, crossing, s.filter)
    : selectAll(s.model, s.view, s.filter);
  // Izolovat popisy: model je nevybíratelný (stejně jako klikem), zůstávají kóty.
  if (s.screen.isolate) return { dimensionIds: got.dimensionIds };
  // Značku pohledu klikem vybrat nejde (jen řez) – rámeček ji proto nebere; Ctrl+A + Delete by smazal pohledy.
  const sectionIds = got.sectionIds.filter((id) => s.model.sections[id]?.kind === 'section');
  return uiPick({ ...got, sectionIds });
}
