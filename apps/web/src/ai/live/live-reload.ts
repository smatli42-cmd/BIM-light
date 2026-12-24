// Načtení souboru po project_save mostu (navrh-most-nazivo, oprava 2026-12-09): AI pracovala v souboru, který
// má stránka otevřený (týž GlobalId projektu), a uložila ho – stránka ho načte stejnou cestou jako Soubor ›
// Otevřít (verze v prohlížeči, nové sezení = nový stav, Zpět začíná znovu). Neuložené změny v programu = dotaz
// uživatele; odmítnutí nic nemění a AI dostane `refused`. Během dávky AI nebo náhledu okna AI se nenačítá.
import {
  LIVE_RELOAD_REFUSED,
  loadProjectText,
  type Model,
  type ProjectArchive,
  type ToolReply,
} from '@bim-light/core';
import { openSession } from '../../app/boot.ts';
import { browserArchive } from '../../platform/project-platform.ts';
import { editLock } from '../../session/edit-lock.ts';
import { flushAutosave, isDirty, projectTitle, type ProjectInit } from '../../session/project.ts';
import type { Session } from '../../session/session.ts';
import { userEditing } from '../../session/user-editing.ts';
import { aiState } from '../ai-state.ts';
import { knownLive } from './live-runner.ts';

const fail = (code: string, message: string): ToolReply => ({ ok: false, error: { code, message } });

/** Co stránka k načtení potřebuje (v testu náhrady: dotaz, otevření sezení, úložiště). */
export interface ReloadDeps {
  confirm(text: string): boolean;
  open(model: Model, init: ProjectInit): Session;
  load: typeof loadProjectText;
  archive: ProjectArchive;
}

const browserDeps: ReloadDeps = {
  confirm: (t) => window.confirm(t),
  open: openSession,
  load: loadProjectText,
  archive: browserArchive,
};

/** Důvod, proč teď nenačítat (dávka AI, okno AI), nebo null. */
function blocked(s: Session): ToolReply | null {
  if (editLock(s))
    return fail('busy', 'V programu běží úprava AI (dávka) – soubor se nenačetl. Nejdřív ai_batch commit.');
  if (aiState(s).status !== 'idle')
    return fail('busy', 'V programu čeká náhled okna AI (Potvrdit / Zahodit) – soubor se nenačetl.');
  const editing = userEditing(s);
  if (editing) return fail('busy', `${editing} – soubor se nenačetl. Počkej, až úpravy skončí.`);
  return null;
}

/** Načtení; výjimka (úložiště, otevření) jde AI zpět jako chyba – řetěz volání mostu se nezastaví. */
export async function liveReload(
  s: Session,
  args: Record<string, unknown>,
  deps: ReloadDeps = browserDeps,
): Promise<ToolReply> {
  try {
    return await reload(s, args, deps);
  } catch (e) {
    return fail('exception', e instanceof Error ? e.message : String(e));
  }
}

async function reload(s: Session, args: Record<string, unknown>, deps: ReloadDeps): Promise<ToolReply> {
  const { fileName, text, projectId } = args;
  if (typeof fileName !== 'string' || typeof text !== 'string' || typeof projectId !== 'string')
    return fail('invalid', 'app.reload čeká fileName, text a projectId');
  if (s.model.project.id !== projectId)
    return fail('other-project', 'V programu je teď otevřený jiný projekt – soubor se nenačetl.');
  const busy = blocked(s);
  if (busy) return busy;
  const dirty = isDirty(s);
  const ask =
    `AI uložila soubor ${fileName}. Načíst ho do programu? Neuložené změny projektu „${projectTitle(s)}“ ` +
    'se zahodí (zůstanou jen ve verzích v prohlížeči).';
  if (dirty && !deps.confirm(ask))
    return fail(LIVE_RELOAD_REFUSED, 'Uživatel odmítl načíst soubor – program ukazuje svůj stav.');
  const model = s.model;
  await flushAutosave(s, deps.archive);
  const r = await deps.load(deps.archive, text, fileName);
  if (!r.ok) return fail('file', r.error);
  // Mezi dotazem a načtením se v programu něco změnilo (úprava, dávka) – nic nezahodit bez dotazu.
  if (s.model !== model || blocked(s))
    return fail('changed', 'Program se mezitím změnil – soubor se nenačetl. Zkus project_save znovu.');
  // Bez odkazu na soubor (most posílá jen jméno, ne cestu): první Ctrl+S = Uložit jako, nic cizího se nepřepíše.
  const n = deps.open(r.model, { fileName, issues: r.issues });
  knownLive(n);
  n.toast(`AI uložila ${fileName} – program ho načetl.`);
  return { ok: true, data: { reloaded: true, fileName, discardedUnsaved: dirty } };
}
