// Úpravy se Zrušit na konci (RD-28): Upravit skupinu a Editor 2D umí vrátit celý model do stavu na začátku. Co by
// mezitím zapsala AI, by zmizelo s nimi, proto do té doby zápis AI (most i okno AI) čeká.
import { editor2dBlock } from './editor2d.ts';
import { groupUi } from './groups.ts';
import type { Session } from './session.ts';

/** Věta, proč AI teď nesmí zapisovat, nebo null. */
export function userEditing(s: Session): string | null {
  if (groupUi(s).edit) return 'Uživatel právě upravuje skupinu';
  if (editor2dBlock(s)) return 'Uživatel má otevřený Editor 2D';
  return null;
}
