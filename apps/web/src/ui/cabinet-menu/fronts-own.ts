// Čela nezávislá na přihrádkách: zapnutí hned vybere první čelo, vypnutí se vrací krokem Zpět.
import { frontCellRef, type Cabinet } from '@bim-light/core';
import { pickBoard } from '../../session/cabinet-board.ts';
import type { Session } from '../../session/session.ts';

const LOST = 'Čela se zase řídí přihrádkami. Ruční dělení čel vrátí Zpět (Ctrl+Z).';

export function independent(s: Session, c: Cabinet, on: boolean) {
  if (!s.run('cabinet.setFrontsIndependent', { cabinetId: c.id, on }).ok) return;
  if (!on) {
    pickBoard(s, c.id, null);
    return s.toast(LOST);
  }
  const first = s.model.cabinets[c.id]?.boards.find((b) => frontCellRef(b)?.grid === 'fronts');
  if (first) pickBoard(s, c.id, first.id);
}
