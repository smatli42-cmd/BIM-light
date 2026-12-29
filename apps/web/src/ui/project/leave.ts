// Odchod z projektu (Nový, Otevřít, ukázka): rozpracovaná práce se nejdřív uloží do prohlížeče, takže se nic
// neztratí a není třeba se ptát. Zeptá se jen, když uložení do prohlížeče nejde (málo místa, chyba).
import { keepUnsaved } from '@bim-light/core';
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

/**
 * Odchod ke starší verzi téhož projektu (Obnovit): neuložená práce zůstane mezi verzemi natrvalo, průběžné verze by
 * další kreslení vytlačilo. Právě obnovená a nezměněná verze v seznamu už je, ta se nechává být.
 */
export async function leaveForOlder(s: Session): Promise<boolean> {
  if (!(await leaveProject(s))) return false;
  const st = projectState(s);
  if (!isDirty(s) || st.failed || s.model === st.restored) return true;
  const problem = await keepUnsaved(browserArchive, st.key);
  if (problem)
    s.toast(`Nic se neobnovilo, tvou práci se nepodařilo odložit: ${problem}. Ulož ji do souboru.`, 'bad');
  return !problem;
}
