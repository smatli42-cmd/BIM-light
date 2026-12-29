// Průběžné ukládání do prohlížeče nefunguje (málo místa, chyba databáze): lišta zůstane, dokud se práce neuloží.
// Hláška sama po pár vteřinách zmizí a dlouhá práce by pak byla jen v paměti karty (docs/STAV-ukladani.md 40).
import { openBackupWindow, VERSIONS_MENU } from '../../session/backup-ui.ts';
import { isDirty, projectState } from '../../session/project.ts';
import type { Session } from '../../session/session.ts';
import { useSession } from '../use-session.ts';
import { saveFile } from './save.ts';

export function StorageBanner({ s }: { s: Session }) {
  useSession(s);
  const { failed, problem, autosaved } = projectState(s);
  if (!failed || !isDirty(s) || s.model === autosaved) return null;
  return (
    <div class="safe-banner" role="alert" data-testid="storage-banner">
      <span>
        <strong>Práce se teď průběžně neukládá</strong>
        {problem && ` (${problem})`}. Kdyby karta spadla, přijdeš o změny od posledního uložení. Ulož projekt
        do souboru, místo uvolníš v {VERSIONS_MENU}.
      </span>
      <button data-testid="storage-save" onClick={() => void saveFile(s)}>
        Uložit
      </button>
      <button data-testid="storage-backups" onClick={() => openBackupWindow(s, 'list')}>
        Zálohy…
      </button>
    </div>
  );
}
