// Soubor › Zálohy… (docs/STAV-ukladani.md 32): zálohy ze složky na disku a verze z prohlížeče v jednom seznamu,
// nejnovější nahoře. Obnovit otevře zálohu jako týž projekt; Uklidit staré verze platí pro prohlížeč.
import type { VersionKind } from '@bim-light/core';
import { useEffect, useState } from 'preact/hooks';
import { backupsOnDisk, browserArchive } from '../../platform/project-platform.ts';
import { backupWindow, closeBackupWindow, openBackupWindow } from '../../session/backup-ui.ts';
import { flushAutosave, projectState } from '../../session/project.ts';
import type { Session } from '../../session/session.ts';
import { Button } from '../kit/Button.tsx';
import { Dialog } from '../kit/Dialog.tsx';
import { cleanupVersions, restoreVersion } from './actions.ts';
import { diskBackups, restoreBackup } from './backup-actions.ts';
import { backupRows, rowTimes, type BackupRow, type BackupRows } from './backup-rows.ts';

const KIND: Record<VersionKind, string> = {
  auto: 'průběžná',
  manual: 'ruční uložení',
  original: 'před převodem na novou verzi',
  opened: 'otevřený soubor',
};

/** Odkud řádek je a co to je. */
function describe({ disk, version }: BackupRow) {
  if (disk)
    return {
      from: 'disk',
      kind: disk.original ? KIND.original : 'předchozí verze souboru',
      label: `${disk.dir} › ${disk.file}`,
    };
  return { from: 'prohlížeč', kind: version ? KIND[version.kind] : '', label: version?.label ?? '' };
}

function restore(s: Session, { disk, version }: BackupRow, time: string) {
  closeBackupWindow(s);
  if (disk) void restoreBackup(s, disk, time);
  else if (version) void restoreVersion(s, version.id);
}

const size = (n: number) =>
  n < 1024 * 1024
    ? `${Math.max(1, Math.round(n / 1024))} kB`
    : `${(n / 1024 / 1024).toLocaleString('cs-CZ', { maximumFractionDigits: 1 })} MB`;

/** Verze z prohlížeče (po uložení rozdělané změny) a zálohy z disku. */
function useBackups(s: Session) {
  const [rows, setRows] = useState<BackupRows | null>(null);
  const [problem, setProblem] = useState<string>();
  const { key } = projectState(s);
  const load = async () => {
    const disk = await diskBackups(key);
    await flushAutosave(s, browserArchive);
    const versions = await browserArchive.versions(key).catch(() => []);
    setRows(backupRows(disk.list, versions));
    setProblem(disk.problem);
  };
  const reload = () => void load();
  useEffect(reload, []);
  return { rows, problem, reload };
}

function Item({ s, r, time }: { s: Session; r: BackupRow; time: string }) {
  const d = describe(r);
  return (
    <li class="sample backup-item" data-testid="backup-item" data-from={d.from}>
      <div>
        <strong>{time}</strong>{' '}
        <span class="muted">
          {d.from} · {d.kind} · {size(r.size)}
        </span>
        {d.label && <p class="muted">{d.label}</p>}
      </div>
      {r.current ? (
        <span class="muted">aktuální</span>
      ) : (
        <Button testid="backup-restore" onClick={() => restore(s, r, time)}>
          Obnovit
        </Button>
      )}
    </li>
  );
}

/** Řádky a pod nimi sbalené průběžné verze. */
function Rows({ s, list }: { s: Session; list: BackupRows }) {
  const [open, setOpen] = useState(false);
  const times = rowTimes([...list.rows, ...list.auto]);
  const item = (r: BackupRow) => <Item key={r.id} s={s} r={r} time={times.get(r.id) ?? ''} />;
  if (list.rows.length + list.auto.length === 0)
    return <p class="muted">Projekt zatím nemá žádnou zálohu.</p>;
  return (
    <>
      <ul class="samples">{list.rows.map(item)}</ul>
      {list.auto.length > 0 && (
        <button
          type="button"
          class="btn backup-auto"
          data-testid="backups-auto"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? '▾' : '▸'} Průběžné verze z prohlížeče ({list.auto.length})
        </button>
      )}
      {open && <ul class="samples">{list.auto.map(item)}</ul>}
    </>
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
      {rows && <Rows s={s} list={rows} />}
    </Dialog>
  );
}

export function BackupsDialog({ s }: { s: Session }) {
  return backupWindow(s) === 'list' ? <List key={projectState(s).key} s={s} /> : null;
}
