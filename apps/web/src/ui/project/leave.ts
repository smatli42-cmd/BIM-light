// Odchod z projektu (Nový, Otevřít, ukázka): rozpracovaná práce se nejdřív uloží do prohlížeče, takže se nic
// neztratí a není třeba se ptát. Zeptá se jen, když uložení do prohlížeče nejde (málo místa, chyba).
import { browserArchive } from '../../platform/project-platform.ts';
import { flushAutosave, isDirty, projectState, projectTitle } from '../../session/project.ts';
import type { Session } from '../../session/session.ts';
import { endLesson } from '../../lessons/runner.ts';
import { blockedByLock } from '../../session/edit-lock.ts';

export async function leaveProject(s: Session): Promise<boolean> {
  // AI upravuje projekt přes most (RC 2): jiný projekt až po konci dávky nebo Přerušit.
  if (blockedByLock(s)) return false;
  // Běží-li cvičná lekce, nejdřív se vrátí projekt uživatele, aby se uložil on (revize 05-1).
  endLesson(s);
  await flushAutosave(s, browserArchive);
  if (!isDirty(s) || !projectState(s).failed) return true;
  return window.confirm(
    `Projekt „${projectTitle(s)}“ má neuložené změny a do prohlížeče se uložit nepodařilo. Zahodit je?`,
  );
}
