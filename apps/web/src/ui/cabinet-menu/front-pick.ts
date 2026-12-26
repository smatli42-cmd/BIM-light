// Výběr po změně druhu čela: když vybrané čelo nebo posuvné křídlo zmizí, vybere se čelo, které ho nahradilo (jinak jeho
// přihrádka), a panel zůstane na téže záložce a stránce, takže jde hned zkusit další druh.
import { frontCellRef, type Cabinet } from '@bim-light/core';
import { pickBoard, pickSpaces } from '../../session/cabinet-board.ts';
import { menuOf, openMenuPage } from '../../session/cabinet-menu.ts';
import type { Session } from '../../session/session.ts';
import { pickedBoard, type FrontAt } from './ctx.ts';

/** Zapamatuje si výběr před změnou; vrácená funkce ho po změně polí `at` srovná. */
export function keepFrontPick({ s, c }: { s: Session; c: Cabinet }): (at: readonly FrontAt[]) => void {
  const was = pickedBoard(c);
  if (!was) return () => undefined;
  const { tab, page } = menuOf(c);
  return ([first]) => {
    const now = s.model.cabinets[c.id];
    // Číslo dílce může po přestavbě dostat jiný dílec, proto rozhoduje i jeho klíč.
    if (!now || !first || now.boards.some((b) => b.id === was.id && b.gen === was.gen)) return;
    const front = now.boards.find((b) => {
      const ref = frontCellRef(b);
      return ref?.path.join() === first.path.join() && (ref.grid === 'fronts') === first.fronts;
    });
    if (front) pickBoard(s, c.id, front.id);
    else pickSpaces(s, c.id, first.fronts ? [] : [first.path]);
    openMenuPage(s, now, page, tab);
  };
}
