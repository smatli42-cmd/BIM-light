// Obnova po pádu / zavření (sekce 17): při startu nabídne neuloženou práci z prohlížeče. Nabídne se jednou za
// načtení stránky; funguje i v bezpečném režimu a s ukázkou v adrese (ukázka je samostatný projekt).
import type { ArchiveMeta } from '@bim-light/core';
import { useEffect, useState } from 'preact/hooks';
import { openElsewhere } from '../../platform/project-locks.ts';
import { browserArchive } from '../../platform/project-platform.ts';
import { projectState } from '../../session/project.ts';
import type { Session } from '../../session/session.ts';
import { watchRecovery } from './recovery-offer.ts';
import { resumeProject } from './reload.ts';
import { dismissRecovery, openRecent, versionTime } from './actions.ts';

/** Nabídka od startu stránky; přežije výměnu sezení. Po zavření uživatelem už se nevrátí. */
let offered: ArchiveMeta[] = [];
let closed = false;
let started = false;
const views = new Set<() => void>();

const offer = (list: ArchiveMeta[]) => {
  offered = list;
  for (const f of views) f();
};

/** Po Načíst znovu se napřed otevře projekt, který byl otevřený. */
function start(s: Session) {
  if (started) return;
  started = true;
  const source = {
    recoverable: () => browserArchive.recoverable(),
    elsewhere: openElsewhere,
    wait: (ms: number) => new Promise<void>((r) => setTimeout(r, ms)),
  };
  void resumeProject(s)
    .catch((e: unknown) => console.error('[načíst znovu]', e))
    .then(() => watchRecovery(source, offer))
    .catch((e: unknown) => console.warn('[obnova práce]', e));
}

export function RecoveryBanner({ s }: { s: Session }) {
  const [, redraw] = useState(0);
  useEffect(() => {
    const view = () => redraw((n) => n + 1);
    views.add(view);
    start(s);
    return () => void views.delete(view);
  }, []);
  const list = offered.filter((m) => m.key !== projectState(s).key);
  const first = list[0];
  if (closed || !first) return null;
  const name =
    first.fileName?.replace(/\.bim$/i, '') ?? (first.sample ? `Ukázka – ${first.name}` : first.name);
  const close = () => {
    closed = true;
    redraw((n) => n + 1);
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
