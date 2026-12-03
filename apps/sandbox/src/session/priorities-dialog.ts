// Okno Nastavení → Priority spojování: otevření a zavření. Při otevření se zapamatuje místo v historii –
// Zpět v okně nevrátí nic staršího (revize 62-1; stejný mechanismus jako úpravy skupiny).
import { openUndoScope } from './history.ts';
import type { Session } from './session.ts';

export function openPriorities(s: Session) {
  openUndoScope(s, 'priorities', () => s.prioritiesOpen);
  s.prioritiesOpen = true;
  s.changed();
}

export function closePriorities(s: Session) {
  s.prioritiesOpen = false;
  s.changed();
}
