// Řádky okna Zálohy (docs/STAV-ukladani.md 36): zálohy z disku a verze z prohlížeče, stejný obsah jen jednou,
// průběžné verze zvlášť (okno je sbalí). Nic se nemaže, jen se neukazuje dvakrát totéž.
import type { ArchiveVersionInfo, DiskBackup, VersionKind } from '@bim-light/core';

export interface BackupRow {
  readonly id: string;
  /** Kdy byl tenhle stav naposledy uložený (ISO). */
  readonly at: string;
  readonly disk?: DiskBackup;
  readonly version?: ArchiveVersionInfo;
  readonly size: number;
  /** Stav, ze kterého se právě pracuje. */
  readonly current: boolean;
}

export interface BackupRows {
  readonly rows: readonly BackupRow[];
  /** Průběžné verze, jejichž obsah nemá žádný jiný řádek. */
  readonly auto: readonly BackupRow[];
}

/** Který řádek se stejným obsahem zůstane: disk, pak verze s nejvíc říkajícím popisem. */
const RANK: Record<VersionKind, number> = { original: 1, manual: 2, opened: 3, auto: 4 };
const rank = (r: BackupRow) => (r.version ? RANK[r.version.kind] : 0);

const newest = (a: BackupRow, b: BackupRow) => b.at.localeCompare(a.at) || b.id.localeCompare(a.id);

/** Ze seznamů (oba od nejnovějšího) složí řádky; první verze v prohlížeči je současný stav. */
export function backupRows(disk: readonly DiskBackup[], versions: readonly ArchiveVersionInfo[]): BackupRows {
  const all: { row: BackupRow; stamp: string }[] = [
    ...disk.map((b) => ({
      stamp: b.stamp,
      row: { id: `${b.dir}/${b.file}`, at: b.savedAt, disk: b, size: b.size, current: false },
    })),
    ...versions.map((v, i) => ({
      // Verze uložená starším programem otisk nemá: ukáže se vždy.
      stamp: v.stamp ?? v.id,
      row: { id: v.id, at: v.createdAt, version: v, size: v.size, current: i === 0 },
    })),
  ];
  const same = new Map<string, BackupRow>();
  for (const { row, stamp } of all) {
    const old = same.get(stamp);
    if (!old) {
      same.set(stamp, row);
      continue;
    }
    const keep = rank(row) < rank(old) ? row : old;
    same.set(stamp, { ...keep, at: row.at > old.at ? row.at : old.at, current: old.current || row.current });
  }
  const list = [...same.values()].sort(newest);
  const hidden = (r: BackupRow) => r.version?.kind === 'auto' && !r.current;
  return { rows: list.filter((r) => !hidden(r)), auto: list.filter(hidden) };
}

/** Časy řádků: sekundy jen u těch, které mají stejnou minutu. */
export function rowTimes(rows: readonly BackupRow[]): ReadonlyMap<string, string> {
  const text = (at: string, second: boolean) =>
    new Date(at).toLocaleString('cs-CZ', {
      day: 'numeric',
      month: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      ...(second ? { second: '2-digit' } : {}),
    });
  const count = new Map<string, number>();
  for (const r of rows) count.set(text(r.at, false), (count.get(text(r.at, false)) ?? 0) + 1);
  return new Map(rows.map((r) => [r.id, text(r.at, (count.get(text(r.at, false)) ?? 0) > 1)]));
}
