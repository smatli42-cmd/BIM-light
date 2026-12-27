// Platforma ukládání projektu v prohlížeči (základ 13): soubory + úložiště verzí v IndexedDB.
// Tauri později dodá stejné rozhraní ProjectPlatform s diskem a složkou záloh.
import { ProjectArchive, type ProjectPlatform } from '@bim-light/core';
import { flag } from '../flags.ts';
import { idbArchive } from './archive-idb.ts';
import { browserBackups, hasFolderAccess } from './backup-folder.ts';
import { browserFiles } from './files-browser.ts';

/** Zálohy souboru do složky: přepínač `zalohy` a prohlížeč, který umí psát do složek. */
export const backupsOnDisk = () => flag('zalohy') && hasFolderAccess();

export const browserProjectPlatform: ProjectPlatform = {
  files: browserFiles,
  archive: idbArchive,
  // Čte se při každém uložení: vybraná složka i podpora prohlížeče se zjistí až tehdy.
  get backups() {
    return backupsOnDisk() ? browserBackups : undefined;
  },
  now: () => new Date(),
};

export const browserArchive = new ProjectArchive(idbArchive, () => new Date());
