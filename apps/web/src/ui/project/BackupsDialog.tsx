// Soubor › Zálohy… (docs/STAV-ukladani.md 32): zálohy ze složky na disku a verze z prohlížeče v jednom seznamu,
// nejnovější nahoře. Obnovit otevře zálohu jako týž projekt; Uklidit staré verze platí pro prohlížeč.
import type { ArchiveVersionInfo, DiskBackup } from '@bim-light/core';
import { useEffect, useState } from 'preact/hooks';
import { backupsOnDisk, browserArchive } from '../../platform/project-platform.ts';
import { backupWindow, closeBackupWindow, openBackupWindow } from '../../session/backup-ui.ts';
import { flushAutosave, projectState } from '../../session/project.ts';
import type { Session } from '../../session/session.ts';
import { Button } from '../kit/Button.tsx';
import { Dialog } from '../kit/Dialog.tsx';
import { cleanupVersions, restoreVersion, versionTime } from './actions.ts';
import { diskBackups, restoreBackup } from './backup-actions.ts';
import { KIND } from './VersionsDialog.tsx';

interface Row {
  readonly id: string;
  readonly at: string;
  readonly from: 'disk' | 'prohlížeč';
  readonly kind: string;
  readonly label: string;
  readonly size: number;
  readonly current?: boolean;
  readonly restore: (s: Session) => Promise<unknown>;
}

const diskRow = (b: DiskBackup): Row => ({
  id: `${b.dir}/${b.file}`,
  at: b.savedAt,
  from: 'disk',
  kind: b.original ? KIND.original : 'předchozí verze souboru',
  label: `${b.dir} › ${b.file}`,
  size: b.size,
  restore: (s) => restoreBackup(s, b, versionTime(b.savedAt)),
});

const browserRow = (v: ArchiveVersionInfo, i: number): Row => ({
  id: v.id,
  at: v.createdAt,
  from: 'prohlížeč',
  kind: KIND[v.kind],
  label: v.label ?? '',
  size: v.size,
  current: i === 0,
  restore: (s) => restoreVersion(s, v.id),
});

const size = (n: number) =>
  n < 1024 * 1024
    ? `${Math.max(1, Math.round(n / 1024))} kB`
    : `${(n / 1024 / 1024).toLocaleString('cs-CZ', { maximumFractionDigits: 1 })} MB`;

/** Verze z prohlížeče (po uložení rozdělané změny) a zálohy z disku. */
function useBackups(s: Session) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [problem, setProblem] = useState<string>();
  const { key } = projectState(s);
  const load = async () => {
    const disk = await diskBackups(key);
    await flushAutosave(s, browserArchive);
    const versions = await browserArchive.versions(key).catch(() => []);
    const all = [...versions.map(browserRow), ...disk.list.map(diskRow)];
    setRows(all.sort((a, b) => b.at.localeCompare(a.at)));
    setProblem(disk.problem);
  };
  const reload = () => void load();
  useEffect(reload, []);
  return { rows, problem, reload };
}

function Item({ s, r }: { s: Session; r: Row }) {
  return (
    <li class="sample backup-item" data-testid="backup-item" data-from={r.from}>
      <div>
        <strong>{versionTime(r.at)}</strong>{' '}
        <span class="muted">
          {r.from} · {r.kind} · {size(r.size)}
        </span>
        {r.label && <p class="muted">{r.label}</p>}
      </div>
      {r.current ? (
        <span class="muted">aktuální</span>
      ) : (
        <Button testid="backup-restore" onClick={() => (closeBackupWindow(s), void r.restore(s))}>
          Obnovit
        </Button>
      )}
    </li>
  );
}

function List({ s }: { s: Session }) {
  const { rows, problem, reload } = useBackups(s);
  const close = () => closeBackupWindow(s);
  const { key } = projectState(s);
  return (
    <Dialog
      title="Zálohy"
      testid="backups-dialog"
      size="sm"
      onClose={close}
      footStart={
        <>
          {backupsOnDisk() && (
            <Button testid="backups-settings" onClick={() => openBackupWindow(s, 'settings')}>
              Nastavení záloh…
            </Button>
          )}
          <Button
            testid="versions-cleanup"
            title="V prohlížeči nechá jen 3 nejnovější průběžné verze; ruční uložení a zálohy na disku zůstanou"
            onClick={() => void cleanupVersions(s, key).then(reload)}
          >
            Uklidit staré verze
          </Button>
        </>
      }
      footEnd={<Button onClick={close}>Zavřít</Button>}
    >
      <p class="muted">
        Obnovit otevře starší stav, soubor se změní až dalším Uložit. V prohlížeči se drží posledních{' '}
        {browserArchive.keep} průběžných verzí a všechna ruční uložení.
      </p>
      {problem && <p data-testid="backups-problem">Zálohy na disku teď nejdou číst: {problem}.</p>}
      {rows === null && <p class="muted">Načítám…</p>}
      {rows?.length === 0 && <p class="muted">Projekt zatím nemá žádnou zálohu.</p>}
      <ul class="samples">
        {rows?.map((r) => (
          <Item key={r.id} s={s} r={r} />
        ))}
      </ul>
    </Dialog>
  );
}

export function BackupsDialog({ s }: { s: Session }) {
  return backupWindow(s) === 'list' ? <List key={projectState(s).key} s={s} /> : null;
}
