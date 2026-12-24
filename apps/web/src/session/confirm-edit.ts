// Odchod z pole čísla nad plátnem (Overlays › ValueEditor): klik do plátna, jiného okna nebo mimo program.
import type { Session } from './session.ts';

/**
 * Odchod z pole klikem jinam potvrdí rozepsané číslo jako u ostatních polí (revize 2026-12-24, 36); nepřepsané
 * pole se jen zavře. Esc ho zavře bez zápisu.
 */
export function confirmValueEdit(s: Session) {
  const ed = s.valueEdit;
  if (!ed) return;
  s.valueEdit = null;
  if (ed.typed !== undefined && ed.typed !== ed.value) ed.commit(ed.typed);
  s.changed();
}
