// Ikona Uložit v horní liště: totéž co Ctrl+S, tečka = neuložené změny. Pod ní se po prvním uložení jednou nabídne
// výběr složky záloh (nic nezakrývá ani nezastaví, jde odložit).
import { backupWindow, closeBackupWindow } from '../../session/backup-ui.ts';
import { isDirty } from '../../session/project.ts';
import type { Session } from '../../session/session.ts';
import { IconButton } from '../icons/Icon.tsx';
import { Button } from '../kit/Button.tsx';
import { saveFile } from './actions.ts';
import { chooseFolder, postponeFolder } from './backup-actions.ts';

/** Které složky Chrome odmítne; okno systému to samo neporadí. */
export const FOLDER_HINT =
  'Celé Dokumenty, Plochu ani Stažené soubory prohlížeč nepovolí. Založ v nich vlastní složku, třeba „Zálohy BIM-light“.';

function FolderOffer({ s }: { s: Session }) {
  return (
    <div class="pop-card save-offer" role="dialog" aria-label="Zálohy na disku" data-testid="backup-offer">
      <strong>Zálohy na disku</strong>
      <p>Vyber jednou složku a každé Uložit v ní nechá i předchozí verzi souboru, aby se k ní dalo vrátit.</p>
      <p class="muted">{FOLDER_HINT}</p>
      <div class="btn-row">
        <Button testid="backup-offer-later" onClick={() => postponeFolder(s)}>
          Teď ne
        </Button>
        <Button
          kind="primary"
          testid="backup-offer-pick"
          onClick={() => void chooseFolder(s).then((ok) => ok && closeBackupWindow(s))}
        >
          Vybrat složku…
        </Button>
      </div>
    </div>
  );
}

export function SaveButton({ s }: { s: Session }) {
  const dirty = isDirty(s);
  return (
    <span class="save-box">
      <IconButton
        icon="save"
        label={dirty ? 'Uložit neuložené změny' : 'Uložit'}
        shortcut="Ctrl+S"
        testid="save"
        onClick={() => void saveFile(s)}
      />
      {dirty && <span class="save-dot" data-testid="save-dot" />}
      {backupWindow(s) === 'offer' && <FolderOffer s={s} />}
    </span>
  );
}
