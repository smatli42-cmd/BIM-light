// Nastavení › Zálohy…: kolik záloh držet a do které složky (docs/STAV-ukladani.md 31). Platí pro všechny projekty.
import { BACKUP_COUNT_MAX } from '@bim-light/core';
import { useEffect, useState } from 'preact/hooks';
import { backupSettings, setBackupCount, type BackupSettings } from '../../platform/backup-folder.ts';
import { backupsOnDisk } from '../../platform/project-platform.ts';
import { backupWindow, closeBackupWindow, openBackupWindow } from '../../session/backup-ui.ts';
import type { Session } from '../../session/session.ts';
import { Button } from '../kit/Button.tsx';
import { Dialog } from '../kit/Dialog.tsx';
import { Input } from '../kit/Input.tsx';
import { MenuItem, MenuSep } from '../kit/Menu.tsx';
import { typedNumber } from '../kit/typed-number.ts';
import { allowFolder, chooseFolder } from './backup-actions.ts';
import { FOLDER_HINT } from './SaveButton.tsx';

/** Řádek v nabídce Nastavení; bez přístupu ke složkám (Firefox, Safari) není co nastavit. */
export function BackupSettingsItem({ s, close }: { s: Session; close: () => void }) {
  if (!backupsOnDisk()) return null;
  return (
    <>
      <MenuItem
        testid="settings-backups"
        label="Zálohy…"
        title="Kolik předchozích verzí souboru držet a v které složce"
        onClick={() => (close(), openBackupWindow(s, 'settings'))}
      />
      <MenuSep />
    </>
  );
}

function Folder({ s, set, reload }: { s: Session; set: BackupSettings; reload: () => void }) {
  return (
    <>
      <div class="backup-row">
        <span>Složka záloh</span>
        <strong data-testid="backup-folder">{set.folder ?? 'není vybraná'}</strong>
        <Button testid="backup-folder-pick" onClick={() => void chooseFolder(s).then(reload)}>
          {set.folder ? 'Změnit…' : 'Vybrat…'}
        </Button>
      </div>
      {set.folder && !set.allowed && (
        <div class="backup-row">
          <span class="backup-wide">
            Prohlížeč teď nemá do složky povolený zápis. Zvol „Povolit při každé návštěvě“, ať se příště
            neptá.
          </span>
          <Button testid="backup-folder-allow" onClick={() => void allowFolder(s).then(reload)}>
            Povolit
          </Button>
        </div>
      )}
      <p class="muted">
        {set.folder ? 'Po změně složky zůstanou dosavadní zálohy v té původní. ' : ''}
        {FOLDER_HINT}
      </p>
    </>
  );
}

function Settings({ s }: { s: Session }) {
  const [set, setSet] = useState<BackupSettings | null>(null);
  const reload = () =>
    void backupSettings()
      .then(setSet)
      .catch(() => s.toast('Nastavení záloh se nepodařilo přečíst.', 'bad'));
  useEffect(reload, []);
  const close = () => closeBackupWindow(s);
  return (
    <Dialog
      title="Zálohy"
      note="platí pro všechny projekty"
      testid="backup-settings"
      size="sm"
      onClose={close}
      footStart={<Button onClick={() => openBackupWindow(s, 'list')}>Zálohy projektu…</Button>}
      footEnd={<Button onClick={close}>Zavřít</Button>}
    >
      {set && (
        <>
          <label class="backup-row">
            <span>Kolik záloh držet</span>
            <Input
              type="number"
              data-testid="backup-count"
              min={0}
              max={BACKUP_COUNT_MAX}
              value={set.count}
              onChange={(e) => {
                const n = typedNumber(e.currentTarget.value, { min: 0, max: BACKUP_COUNT_MAX, whole: true });
                if (Number.isFinite(n)) void setBackupCount(n).then(reload);
              }}
            />
            <span class="muted">{set.count === 0 ? 'zálohy do složky jsou vypnuté' : '0 = vypnuto'}</span>
          </label>
          <Folder s={s} set={set} reload={reload} />
        </>
      )}
    </Dialog>
  );
}

export function BackupSettingsDialog({ s }: { s: Session }) {
  return backupWindow(s) === 'settings' ? <Settings s={s} /> : null;
}
