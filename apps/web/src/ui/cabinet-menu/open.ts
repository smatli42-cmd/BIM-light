// Otevření skupiny v panelu: Vestavby bez výběru vyberou první přihrádku, aby modrá v kresbě byla ta, na
// kterou pole působí. Čela bez výběru platí pro celou skříň.
import type { Cabinet } from '@bim-light/core';
import { pickedBoardsOf, pickedSpacesOf } from '../../session/cabinet-board.ts';
import { dropAutoPick, openMenuPage, openPageWithSpace } from '../../session/cabinet-menu.ts';
import { setPartBrief, type PartUse } from '../../session/part-brief.ts';
import type { Session } from '../../session/session.ts';
import { leavesOf } from '../cabinet-panel/summary.ts';
import type { GroupId } from './catalog.ts';

const PER_SPACE: ReadonlySet<GroupId> = new Set(['vestavby']);

/** Stránka zadání nového dílu pro AI s předvybraným účelem. */
export function aiPart({ s, c }: { s: Session; c: Cabinet }, use: PartUse) {
  setPartBrief(s, { use });
  openMenuPage(s, c, 'novyDil', 'pridat');
}

export function openGroup(s: Session, c: Cabinet, g: GroupId) {
  if (!PER_SPACE.has(g)) dropAutoPick(s, c.id);
  const first = leavesOf(c)[0];
  const free = !pickedSpacesOf(c.id).length && !pickedBoardsOf(c.id).length;
  if (PER_SPACE.has(g) && first && c.corpus && free) openPageWithSpace(s, c, g, first.path);
  else openMenuPage(s, c, g, 'pridat');
}
