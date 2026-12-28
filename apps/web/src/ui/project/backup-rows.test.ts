import type { ArchiveVersionInfo, DiskBackup, VersionKind } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { backupRows, rowTimes } from './backup-rows.ts';

const T = 'STAV-ukladani 36 / přehledné okno Zálohy';
const at = (s: string) => `2026-12-28T01:${s}.000Z`;
const version = (id: string, kind: VersionKind, time: string, stamp?: string): ArchiveVersionInfo => ({
  id,
  key: 'k',
  createdAt: at(time),
  kind,
  schemaVersion: 1,
  size: 10,
  ...(stamp ? { stamp } : {}),
});
const disk = (n: number, time: string, stamp: string): DiskBackup => ({
  dir: 'Dům – zálohy',
  file: `Dům.000${n}.bim`,
  stamp,
  savedAt: at(time),
  size: 10,
});

describe(T, () => {
  it(`${T}: stejný obsah je jednou, z disku má přednost; průběžné verze zvlášť`, () => {
    const { rows, auto } = backupRows(
      [disk(1, '23:10', 'a')],
      [
        version('5', 'manual', '23:40', 'b'),
        version('4', 'auto', '23:39', 'b'),
        version('3', 'auto', '23:30', 'x'),
        version('2', 'manual', '23:11', 'a'),
        version('1', 'auto', '23:09', 'a'),
      ],
    );
    expect(rows.map((r) => [r.disk?.file ?? r.version?.id, r.current])).toEqual([
      ['5', true],
      ['Dům.0001.bim', false],
    ]);
    expect(auto.map((r) => r.id)).toEqual(['3']);
  });

  it(`${T}: každý různý obsah má svůj řádek, i verze bez otisku ze staršího programu`, () => {
    const versions = [
      version('4', 'auto', '23:40'),
      version('3', 'auto', '23:30'),
      version('2', 'manual', '23:20'),
      version('1', 'original', '23:10', 'o'),
    ];
    const { rows, auto } = backupRows([], versions);
    expect([...rows, ...auto].map((r) => r.id).sort()).toEqual(['1', '2', '3', '4']);
    // Rozdělaná práce, ze které se pracuje, se nesbalí.
    expect(rows[0]).toMatchObject({ id: '4', current: true });
  });

  it(`${T}: po obnovení zálohy je současný řádek ten z disku a je nahoře`, () => {
    const { rows } = backupRows(
      [disk(2, '23:20', 'b'), disk(1, '23:10', 'a')],
      [version('9', 'auto', '23:50', 'a'), version('8', 'manual', '23:20', 'b')],
    );
    expect(rows.map((r) => [r.disk?.file, r.current])).toEqual([
      ['Dům.0001.bim', true],
      ['Dům.0002.bim', false],
    ]);
  });

  it(`${T}: sekundy jen u řádků ze stejné minuty`, () => {
    const { rows } = backupRows(
      [],
      [version('3', 'manual', '24:05'), version('2', 'manual', '23:40'), version('1', 'manual', '23:10')],
    );
    const times = [...rowTimes(rows).values()].map((t) => t.split(':').length);
    expect(times).toEqual([2, 3, 3]);
  });
});
