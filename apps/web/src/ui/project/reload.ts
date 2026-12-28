// Načíst znovu z lišty nové verze (nález ZN2812-1): práce se nejdřív dopíše do prohlížeče a po načtení se otevře
// tentýž projekt. Jeho klíč nese adresa jen přes to jedno načtení, takže platí pro tuto kartu a nic se neukládá.
import { isFirstSession } from '../../app/boot.ts';
import { endLesson } from '../../lessons/runner.ts';
import { openElsewhere } from '../../platform/project-locks.ts';
import { browserArchive } from '../../platform/project-platform.ts';
import { blockedByLock } from '../../session/edit-lock.ts';
import { flushAutosave, isDirty, projectState } from '../../session/project.ts';
import type { Session } from '../../session/session.ts';
import { openRecent } from './actions.ts';
import { isSaving } from './save.ts';

const PARAM = 'pokracovat';

let reloading = false;
/** Práce je v prohlížeči a stránka se načítá znovu: varování při zavření by jen mátlo. */
export const isReloading = () => reloading;

/** Dopíše projekt do prohlížeče; false = nepovedlo se, nic se nesmí načíst. */
async function store(s: Session): Promise<boolean> {
  const st = projectState(s);
  // Podruhé kvůli změně, která přišla během zápisu.
  for (let i = 0; i < 2; i++) await flushAutosave(s, browserArchive);
  if (s.model !== st.autosaved) return false;
  if (await browserArchive.store.getMeta(st.key)) return true;
  // Nezměněný projekt ze šablony v prohlížeči ještě není; prázdný nebo ukázku z adresy postaví start sám.
  if (isFirstSession(s)) return true;
  const { sample, fileName } = st;
  return (await browserArchive.save({ model: s.model, kind: 'auto', dirty: isDirty(s), sample, fileName }))
    .ok;
}

export async function reloadProgram(s: Session, reload = () => window.location.reload()) {
  if (blockedByLock(s)) return;
  if (isSaving(s)) return s.toast('Soubor se právě ukládá, zkus to za chvíli.', 'bad');
  endLesson(s);
  if (!(await store(s).catch(() => false)))
    return s.toast('Práci se nepodařilo uložit do prohlížeče. Nejdřív ji ulož do souboru.', 'bad');
  const { key } = projectState(s);
  if (await browserArchive.store.getMeta(key)) setParam(key);
  reloading = true;
  reload();
}

function setParam(key: string | null) {
  const url = new URL(window.location.href);
  if (key) url.searchParams.set(PARAM, key);
  else url.searchParams.delete(PARAM);
  window.history.replaceState(null, '', url.toString());
}

const WAIT_MS = 200;
const TRIES = 15;

/** Po načtení otevře projekt z adresy. Zámek může chvíli držet ještě stará stránka, jinak by se otevřela kopie. */
export async function resumeProject(s: Session): Promise<void> {
  const key = new URLSearchParams(window.location.search).get(PARAM);
  if (!key) return;
  setParam(null);
  for (let i = 0; i < TRIES && (await openElsewhere()).has(key); i++)
    await new Promise((r) => setTimeout(r, WAIT_MS));
  await openRecent(s, key);
}
