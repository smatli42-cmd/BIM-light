// Otevřená skupina panelu skříně (revize rozhraní R7 A): podle ní se řídí i velká kresba vedle panelu – Vnitřek
// ukáže skříň bez dvířek, ostatní skupiny skříň s čely. Jen stav rozhraní (neukládá se, nepatří do Zpět).
import type { Cabinet, Id } from '@bim-light/core';
import { pickedBoardsOf, pickedSpacesOf, pickSpaces } from '../../session/cabinet-board.ts';
import type { Session } from '../../session/session.ts';
import { flag } from '../../flags.ts';
import { leavesOf, type GroupKey } from './summary.ts';

let state: { readonly id: Id; readonly group: GroupKey | null } | null = null;

export const openGroupOf = (id: Id): GroupKey | null => (state?.id === id ? state.group : 'rozmery');

/** Skupiny, které nastavují jednu přihrádku (Vzhled má úchytku a prosklení vybrané přihrádky). */
export const perSpace = (g: GroupKey | null) => g === 'vnitrek' || g === 'cela' || g === 'vzhled';

/**
 * Otevře skupinu (null = sbalí). Vnitřek, Čela a Vzhled nastavují vybranou přihrádku: bez výběru se vybere první, aby
 * modrá přihrádka v kresbě byla i ta, na kterou působí paleta. Ostatní skupiny nastavují celou skříň, výběr
 * přihrádky proto zruší – paleta pak nemění přihrádku, která v kresbě není modrá.
 */
export function setOpenGroup(s: Session, c: Cabinet, group: GroupKey | null) {
  state = { id: c.id, group };
  const first = leavesOf(c)[0];
  const picked = pickedSpacesOf(c.id).length > 0;
  if (perSpace(group) && first && !picked && !pickedBoardsOf(c.id).length) pickSpaces(s, c.id, [first.path]);
  else if (!perSpace(group) && picked) pickSpaces(s, c.id, []);
  else s.changed();
}

/** Klik na přihrádku ve velké kresbě: mimo skupiny přihrádky otevře Čela (schválená maketa okna). */
export function openGroupForPick(id: Id) {
  // Panel nabytek-menu se řídí výběrem sám (session/cabinet-menu.ts).
  if (flag('nabytek-menu')) return;
  if (!perSpace(openGroupOf(id))) state = { id, group: 'cela' };
}
