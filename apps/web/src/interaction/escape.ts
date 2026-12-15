// Esc jako v AutoCADu (standard ručního kreslení 2.15, pokyn uživatele 2026-12-15): běží-li nástroj, první Esc
// zruší rozpracovaný krok nebo nástroj (to řeší plocha a nástroj); když nástroj neběží, Esc zruší celý výběr –
// čáry, kóty i prvky. Jedna funkce pro půdorys, řez, výkres, razítko i okno Editoru 2D.
import type { Session } from '../session/session.ts';

/**
 * Esc ve Výběru: zruší výběr modelu a `extra` (výběr, který plocha drží sama – pomocná kóta bloku).
 * True = něco bylo vybrané a zrušilo se.
 */
export function escapeSelection(s: Session, extra?: () => boolean): boolean {
  if (s.tool.id !== 'select') return false;
  let done = extra?.() ?? false;
  if (!s.selection.empty) {
    s.selection.clear();
    done = true;
  }
  if (done) s.changed();
  return done;
}
