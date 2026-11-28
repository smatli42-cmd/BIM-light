// Položky dočasného skrytí v nabídce pravého tlačítka (Revit: pravé tlačítko › Skrýt v pohledu / Dočasně
// skrýt / izolovat; Archicad: Skrýt vybrané). Platí pro okno, ve kterém se pracuje (session/temporary.ts).
import type { Vec2 } from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import {
  activeViewId,
  hideSelection,
  isolateSelection,
  resetTemporary,
  selectedElements,
  temporaryOf,
} from '../../../session/temporary.ts';
import type { MenuItem } from '../../../session/ui-state.ts';
import { hiddenIn, hideInView, unhideInView } from '../../../session/hidden.ts';

/** Skrýt výběr, Izolovat výběr, Zobrazit vše – podle toho, co jde. */
export function tempItems(s: Session): MenuItem[] {
  const out: MenuItem[] = [];
  if (selectedElements(s).length) {
    out.push({ label: 'Dočasně skrýt výběr (Alt+H)', action: () => void hideSelection(s) });
    out.push({ label: 'Izolovat výběr (Alt+I)', action: () => void isolateSelection(s) });
    out.push({ label: 'Skrýt v pohledu', action: () => void hideInView(s) });
  }
  const viewId = activeViewId(s);
  if (hiddenIn(s, viewId).length)
    out.push({ label: 'Odkrýt vše skryté v pohledu', action: () => void unhideInView(s, viewId) });
  if (temporaryOf(s, activeViewId(s)))
    out.push({ label: 'Zobrazit vše (Alt+R)', action: () => void resetTemporary(s) });
  return out;
}

/** Pravé tlačítko mimo stěnu a otvor: nabídka výběru (trámy, střechy, desky…) nebo jen Zobrazit vše. */
export function tempMenu(s: Session, at: Vec2) {
  const items = tempItems(s);
  if (items.length) s.menu = { title: 'Zobrazení', at, items };
}
