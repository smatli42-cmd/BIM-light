// Výběr jako parametry společné služby přesunu a kopie (selection.move / selection.copy / selection.copyArray):
// všechny druhy, které mají v registru klíč přesunu (`SELECTION_KEYS`). Anotace okna řezu (praporky výškových
// kót, kóty a popisy v řezu) se tu neposouvají – mají vlastní tažení po výkrese.
import { SELECTION_KEYS, selectionSize, type Model, type SelectionIds, type Vec2 } from '@bim-light/core';
import type { Selection } from './selection.ts';
import type { Session } from './session.ts';

export function moveSelectionParams(sel: Selection): SelectionIds {
  return Object.fromEntries(SELECTION_KEYS.filter((k) => sel.of(k).length).map((k) => [k, sel.of(k)]));
}

/**
 * Tah myší posouvá celý výběr (pravidla-interakce: Výběr): je-li v něm víc druhů prvků, jde společná služba,
 * jediný druh má vlastní příkaz (`own`). `preview` = zkušební běh, model se nemění.
 */
export function dragSelection(
  s: Session,
  vector: Vec2,
  own: readonly [string, object],
  preview: true,
): Model | null;
export function dragSelection(
  s: Session,
  vector: Vec2,
  own: readonly [string, object],
  preview?: false,
): null;
export function dragSelection(s: Session, vector: Vec2, own: readonly [string, object], preview = false) {
  const [name, params] = isMixed(s.selection)
    ? ['selection.move', { ...moveSelectionParams(s.selection), vector }]
    : own;
  if (preview) return s.editor.preview(name, params);
  s.run(name, params);
  return null;
}

/** Víc druhů prvků, které jdou přesunout. */
export const isMixed = (sel: Selection) => Object.keys(moveSelectionParams(sel)).length > 1;

/** Je ve výběru něco, co jde přesunout / kopírovat společnou službou? */
export const hasMovable = (sel: Selection) => selectionSize(moveSelectionParams(sel)) > 0;
