// Výběr jako parametry společné služby přesunu a kopie (selection.move / selection.copy / selection.copyArray):
// všechny druhy, které mají v registru klíč přesunu (`SELECTION_KEYS`). Anotace okna řezu (praporky výškových
// kót, kóty a popisy v řezu) se tu neposouvají – mají vlastní tažení po výkrese.
import { SELECTION_KEYS, selectionSize, type SelectionIds } from '@bim-light/core';
import type { Selection } from './selection.ts';

export function moveSelectionParams(sel: Selection): SelectionIds {
  return Object.fromEntries(SELECTION_KEYS.filter((k) => sel.of(k).length).map((k) => [k, sel.of(k)]));
}

/** Je ve výběru něco, co jde přesunout / kopírovat společnou službou? */
export const hasMovable = (sel: Selection) => selectionSize(moveSelectionParams(sel)) > 0;
