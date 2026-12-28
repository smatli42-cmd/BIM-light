// Lišta „Soubor změnil někdo jiný“ (docs/STAV-ukladani.md 38): nabídne načtení, sama nic nenačte ani nezahodí.
import { useEffect } from 'preact/hooks';
import { VERSIONS_MENU } from '../../session/backup-ui.ts';
import { closeChange, shownChange } from '../../session/changed-file.ts';
import { editLock } from '../../session/edit-lock.ts';
import { isDirty, projectState } from '../../session/project.ts';
import type { Session } from '../../session/session.ts';
import { useSession } from '../use-session.ts';
import { loadChanged, watchChanged } from './changed-file.ts';
import { copyName, saveFile } from './save.ts';

/** Dnes jen hodiny, jinak i datum. */
function when(at: Date): string {
  const time = at.toLocaleTimeString('cs-CZ', { hour: '2-digit', minute: '2-digit' });
  if (at.toDateString() === new Date().toDateString()) return `v ${time}`;
  return `${at.toLocaleDateString('cs-CZ', { day: 'numeric', month: 'numeric' })} v ${time}`;
}

export function ChangedFileBanner({ s }: { s: Session }) {
  useSession(s);
  useEffect(() => watchChanged(s), [s, projectState(s).ref]);
  const change = shownChange(s);
  const name = projectState(s).ref?.name;
  if (!change || !name) return null;
  const work = isDirty(s);
  const locked = !!editLock(s);
  return (
    <div class="safe-banner recovery-banner" role="alert" data-testid="changed-file">
      <span>
        Soubor <strong>{name}</strong> změnil někdo jiný {when(change.at)}.
        {change.newer &&
          ' Uložila ho novější verze programu a tahle ho neotevře. Načti stránku programu znovu, nebo ho otevři v té novější.'}
        {!change.newer && work && ` Máš tu neuloženou práci. Po načtení zůstane v ${VERSIONS_MENU}.`}
        {!change.newer && locked && ' Načíst půjde, až AI dokončí úpravu.'}
      </span>
      {work && (
        <button data-testid="changed-copy" onClick={() => void saveFile(s, true, copyName(name))}>
          Uložit moji práci jako kopii…
        </button>
      )}
      {!change.newer && (
        <button data-testid="changed-load" disabled={locked} onClick={() => void loadChanged(s)}>
          {work ? 'Načíst novou verzi' : 'Načíst'}
        </button>
      )}
      <button data-testid="changed-close" onClick={() => closeChange(s)}>
        Zavřít
      </button>
    </div>
  );
}
