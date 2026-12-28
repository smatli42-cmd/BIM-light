// Obnova po pádu / zavření (sekce 17): při startu nabídne neuloženou práci z prohlížeče. Nabídne se jednou za
// načtení stránky; funguje i v bezpečném režimu a s ukázkou v adrese (ukázka je samostatný projekt).
import type { ArchiveMeta } from '@bim-light/core';
import { useEffect, useState } from 'preact/hooks';
import { openElsewhere } from '../../platform/project-locks.ts';
import { browserArchive } from '../../platform/project-platform.ts';
import { projectState } from '../../session/project.ts';
import type { Session } from '../../session/session.ts';
import { resumeProject } from './reload.ts';
import { dismissRecovery, openRecent, versionTime } from './actions.ts';

let offered: Promise<ArchiveMeta[]> | null = null;

const RECHECK_MS = 1000;

/**
 * Projekty s neuloženou prací, které nemá otevřené jiná karta (ta o práci nepřišla, RD-26). Po obnovení stránky
 * může zámek chvíli držet ještě stará stránka, proto se zdánlivě otevřený projekt zkontroluje podruhé.
 */
async function lost(again = true): Promise<ArchiveMeta[]> {
  const list = await browserArchive.recoverable();
  const elsewhere = await openElsewhere();
  if (again && list.some((m) => elsewhere.has(m.key))) {
    await new Promise((r) => setTimeout(r, RECHECK_MS));
    return lost(false);
  }
  return list.filter((m) => !elsewhere.has(m.key));
}

/** Nabídka při startu stránky (pak se už nemění); po Načíst znovu se napřed otevře projekt, který byl otevřený. */
const recoverable = (s: Session) =>
  (offered ??= resumeProject(s)
    .catch((e: unknown) => console.error('[načíst znovu]', e))
    .then(() => lost())
    .catch(() => []));

export function RecoveryBanner({ s }: { s: Session }) {
  const [list, setList] = useState<ArchiveMeta[]>([]);
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    void recoverable(s).then((l) => setList(l.filter((m) => m.key !== projectState(s).key)));
  }, []);
  const first = list[0];
  if (hidden || !first) return null;
  const name =
    first.fileName?.replace(/\.bim$/i, '') ?? (first.sample ? `Ukázka – ${first.name}` : first.name);
  const close = () => {
    offered = Promise.resolve([]);
    setHidden(true);
  };
  return (
    <div class="safe-banner recovery-banner" role="alert" data-testid="recovery-banner">
      <span>
        Neuložená práce z minula: <strong>{name}</strong> (naposledy {versionTime(first.updatedAt)}).
        {list.length > 1 &&
          ` Další neuložené projekty (${list.length - 1}) jsou v Soubor › Poslední projekty.`}
      </span>
      <button data-testid="recovery-open" onClick={() => (close(), void openRecent(s, first.key))}>
        Obnovit
      </button>
      <button
        data-testid="recovery-dismiss"
        title="Nabídka zmizí; práce zůstane v prohlížeči v Posledních projektech"
        onClick={() => (close(), void dismissRecovery(first.key))}
      >
        Teď ne
      </button>
    </div>
  );
}
