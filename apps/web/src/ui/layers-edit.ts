// Úprava kombinace vrstev stylu v panelu Vrstvy (návrh šablon a pohledů 2.3, SP1): ✎ u kombinace v nabídce
// stylu okna Nastavení zobrazení přepne panel Vrstvy do režimu „upravit kombinaci“ – oko a zámek pak píšou
// do kombinace (layerCombination.setStates) pro všechny pohledy stylu, ne do místní úpravy pohledu.
// Jen stav rozhraní (do modelu nepatří), drží se u sezení.
import type { Id } from '@bim-light/core';
import type { Session } from '../session/session.ts';

export interface LayerEdit {
  readonly comboId: Id;
  readonly styleName: string;
  /** Počítadlo žádostí: panel obsahu se při změně otevře na Vrstvách. */
  readonly request: number;
}

const states = new WeakMap<Session, LayerEdit>();
let requests = 0;

/** Upravovaná kombinace; null = panel řídí aktivní pohled (zmizí-li kombinace, režim skončí). */
export function layerEdit(s: Session): LayerEdit | null {
  const e = states.get(s);
  return e && s.model.display.layerCombinations[e.comboId] ? e : null;
}

export function editLayerCombination(s: Session, comboId: Id, styleName: string) {
  states.set(s, { comboId, styleName, request: ++requests });
  s.changed();
}

export function stopLayerEdit(s: Session) {
  states.delete(s);
  s.changed();
}
