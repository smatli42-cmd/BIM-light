// Rozmístit rovnoměrně (standard ručního kreslení 2.8, RK7): jedno kliknutí nad výběrem, krajní prvky stojí.
// Není to nástroj, který by čekal na body – hned po provedení zůstane Výběr se stejným výběrem.
import { moveSelectionParams } from '../../session/move-selection.ts';
import type { Session } from '../../session/session.ts';
import type { Tool } from '../types.ts';
import { SelectTool } from './select/select-tool.ts';

export function distributeSelected(s: Session): Tool {
  s.run('selection.distribute', moveSelectionParams(s.selection));
  return new SelectTool(s);
}
