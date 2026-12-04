// Platforma ukládání projektu v prohlížeči (základ 13): soubory + úložiště verzí v IndexedDB.
// Tauri později dodá stejné rozhraní ProjectPlatform s diskem a složkou záloh.
import { ProjectArchive, type ProjectPlatform } from '@bim-light/core';
import { idbArchive } from './archive-idb.ts';
import { browserFiles } from './files-browser.ts';

export const browserProjectPlatform: ProjectPlatform = {
  files: browserFiles,
  archive: idbArchive,
  now: () => new Date(),
};

export const browserArchive = new ProjectArchive(idbArchive, () => new Date());
