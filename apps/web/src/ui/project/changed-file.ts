// Hlídání souboru otevřeného projektu a načtení jeho nové verze (docs/STAV-ukladani.md 38). Samo nic nenačítá.
import {
  adoptFile,
  checkFile,
  keepUnsaved,
  readChangedFile,
  type Model,
  type ProjectArchive,
  type ProjectPlatform,
} from '@bim-light/core';
import { aiState } from '../../ai/ai-state.ts';
import { isCurrentSession, openSession } from '../../app/boot.ts';
import { browserArchive, browserProjectPlatform } from '../../platform/project-platform.ts';
import { VERSIONS_MENU } from '../../session/backup-ui.ts';
import { watchedFile } from '../../session/changed-file.ts';
import { keepView } from '../../session/keep-view.ts';
import { flushAutosave, isDirty, ownModel, projectState, type ProjectInit } from '../../session/project.ts';
import type { Session } from '../../session/session.ts';
import { blockedByLock } from '../../session/edit-lock.ts';
import { userEditing } from '../../session/user-editing.ts';
import { isSaving } from './save.ts';

export const CHECK_MS = 30_000;

/** Náhrady pro test. */
export interface ChangedFileDeps {
  platform: ProjectPlatform;
  archive: ProjectArchive;
  open(model: Model, init: ProjectInit): Session;
  isCurrent(s: Session): boolean;
}
const browser: ChangedFileDeps = {
  platform: browserProjectPlatform,
  archive: browserArchive,
  open: openSession,
  isCurrent: isCurrentSession,
};

/** Jedna kontrola souboru; výsledek, který mezitím přestal platit (vlastní uložení), se zahodí. */
export async function checkChanged(s: Session, d: ChangedFileDeps = browser): Promise<void> {
  const w = watchedFile(s);
  if (!w || isSaving(s) || !ownModel(s)) return;
  const r = await checkFile(d.platform.files, w.ref, w.seen);
  if (!r || isSaving(s) || projectState(s).ref !== w.ref) return;
  const news = r.change?.stamp !== w.change?.stamp;
  // Vrácení původního obsahu změnu ruší, další stejná se pak zase ohlásí.
  if (!r.change) delete w.closed;
  w.seen = r.seen;
  w.change = r.change;
  if (news) s.changed();
}

/** Kontroluje hned, při návratu do okna a po 30 s, dokud je stránka vidět. */
export function watchChanged(s: Session, check = () => checkChanged(s)): () => void {
  let running = false;
  const run = () => {
    if (running || document.visibilityState !== 'visible') return;
    running = true;
    void check().finally(() => (running = false));
  };
  run();
  const timer = setInterval(run, CHECK_MS);
  window.addEventListener('focus', run);
  document.addEventListener('visibilitychange', run);
  return () => {
    clearInterval(timer);
    window.removeEventListener('focus', run);
    document.removeEventListener('visibilitychange', run);
  };
}

/** Rozdělaná věc, kterou by načtení zahodilo; řekne to a vrátí true. */
function busy(s: Session): boolean {
  if (blockedByLock(s)) return true;
  const why =
    (isSaving(s) && 'Soubor se právě ukládá') ||
    (aiState(s).status !== 'idle' && 'V okně AI čeká návrh') ||
    (userEditing(s) && 'Máš rozdělanou úpravu skupiny nebo Editor 2D');
  if (why) s.toast(`${why}. Nejdřív to dokonči, pak soubor načti.`, 'bad');
  return !!why;
}

const loading = new WeakSet<Session>();

/** Otevře novou verzi souboru se stejným pohledem; neuložená práce zůstane mezi verzemi v prohlížeči. */
export async function loadChanged(s: Session, d: ChangedFileDeps = browser): Promise<void> {
  // Druhý klik, než se soubor přečte (OneDrive ho může teprve stahovat).
  if (loading.has(s)) return;
  loading.add(s);
  try {
    await load(s, d);
  } finally {
    loading.delete(s);
  }
}

async function load(s: Session, d: ChangedFileDeps): Promise<void> {
  const st = projectState(s);
  const { ref, key } = st;
  if (!ref || !ownModel(s) || busy(s)) return;
  const f = await readChangedFile(d.platform.files, ref, key);
  if (!f.ok) return s.toast(f.error, 'bad');
  await flushAutosave(s, d.archive);
  const { model } = s;
  const work = isDirty(s);
  if (work) {
    const problem = st.autosaved === model ? await keepUnsaved(d.archive, key) : 'do prohlížeče se neuložila';
    if (problem)
      return s.toast(
        `Nic se nenačetlo, tvou práci se nepodařilo odložit: ${problem}. Ulož ji jako kopii.`,
        'bad',
      );
  }
  // Uživatel mezitím otevřel jiný projekt.
  if (!d.isCurrent(s)) return;
  // Mezitím přibyla úprava nebo uložení: nic nezahodit.
  if (s.model !== model || st.ref !== ref)
    return s.toast('Projekt se mezitím změnil. Klikni na Načíst znovu.', 'bad');
  if (busy(s)) return;
  const n = d.open(f.model, { ref: f.ref, issues: f.issues });
  keepView(s, n);
  if (!(await adoptFile(d.platform, d.archive, f)))
    n.toast('Nová verze je otevřená, do prohlížeče se ale neuložila. Ulož projekt do souboru.', 'bad');
  n.toast(`Načtená nová verze: ${ref.name}.${work ? ` Tvoje práce zůstala v ${VERSIONS_MENU}.` : ''}`);
  if (f.migratedFrom !== undefined)
    n.toast('Soubor je ze starší verze programu, převede se až dalším Uložit.');
}
