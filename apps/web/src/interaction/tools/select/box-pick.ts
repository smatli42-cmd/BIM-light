// Co vybere rámeček a Ctrl+A v aktivním půdorysu (revize 52-1, 50-5): výsledek jádra `boxSelect` pro všechny
// druhy z registru – stejný jako dotaz selection.box pro AI. Rozhraní jen vynechá druhy, které vybrat neumí.
import { boxSelect, marksLeftOut, selectAll, type Rect } from '@bim-light/core';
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

/** Výběr po Ctrl+A, ve kterém chybějí značky řezů a pohledů. */
const withoutMarks = new WeakMap<Session, string>();

/** Ctrl+A v půdorysu. */
export function selectAllInPlan(s: Session) {
  s.selection.setKinds(boxPick(s, null, false));
  const left = !s.screen.isolate && marksLeftOut(s.model, s.view).length > 0;
  withoutMarks.set(s, left ? s.selection.ids().join() : '');
}

/** Stavový řádek po Ctrl+A, dokud výběr platí; null = nic nechybí. */
export function marksHint(s: Session): string | null {
  const ids = withoutMarks.get(s);
  if (!ids || s.selection.empty || s.selection.ids().join() !== ids) return null;
  return 'Vybrané je vše na podlaží kromě značek řezů a pohledů, ty patří celému domu. Značku řezu přidá Shift+klik.';
}
