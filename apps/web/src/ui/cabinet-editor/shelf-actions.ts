// Pevná police z lišty editoru skříně (připomínka uživatele – police 2): konstrukční police dělí přihrádku
// (dělení řad s příčkou, cabinet.splitSpace); nastavitelné police přihrádky se rozdělí mezi díly a jedna
// z nich se stane pevnou. Shift + klik pevnou polici ubere (cabinet.mergeSpace dělení přihrádky).
import { barOfBoard, type Cabinet } from '@bim-light/core';
import { pickedBoardsOf } from '../../session/cabinet-board.ts';
import type { Session } from '../../session/session.ts';
import { each, outermost } from './editor-actions.ts';

/**
 * Zdvojit (připomínka uživatele – 7): vybrané příčky / pevné police jako dvě desky vedle sebe; jsou-li
 * všechny už zdvojené, vrátí jednu desku. Jeden krok Zpět.
 */
export function doubleBars(s: Session, c: Cabinet) {
  const at = pickedBoardsOf(c.id)
    .map((id) => barOfBoard(c, id))
    .filter((x): x is NonNullable<typeof x> => !!x);
  if (!at.length) return s.toast('Zdvojit: vyber příčku nebo pevnou polici');
  const double = !at.every((x) => x.gap !== null);
  // Už zdvojené desky (i s mezerou uživatele) zůstanou, jak jsou.
  const paths = outermost(at.filter((x) => !double || x.gap === null).map((x) => x.path));
  each(s, double ? 'Zdvojit desku' : 'Jedna deska', paths, (path) =>
    s.run('cabinet.doubleBar', { cabinetId: c.id, path, double }),
  );
}
