// Knihovna Moje atypy v prohlížeči (A5b 3, Rozhodl Code A5b-2): jádro (AtypLibraryStore) nad stejným úložištěm
// IndexedDB jako šablony projektu, klíče „atypy/<id>.json“ (seznam šablon bere jen „sablony/“). Export a import
// souboru `.json` přes dialogy souborů (záloha, jiný počítač).
import { AtypLibraryStore, ATYP_FILE_EXTENSION } from '@bim-light/core';
import { idbTemplatePlatform } from './template-platform.ts';
import { openTextFile, saveTextFile, type TextFileKind } from './text-file.ts';

/** Knihovna Moje atypy uložená v tomto prohlížeči. */
export const browserAtypLibrary = new AtypLibraryStore(idbTemplatePlatform);

const FILE: TextFileKind = {
  description: 'Moje atypy BIM-light',
  extension: ATYP_FILE_EXTENSION,
  testid: 'atyp-library-file-input',
};

/** Uloží export do souboru; vrací název, null = zrušeno. */
export const saveAtypLibraryFile = (suggestedName: string, text: string): Promise<string | null> =>
  saveTextFile(FILE, suggestedName, text);

/** Vybere soubor knihovny nebo položky; vrací text, null = zrušeno. */
export const openAtypLibraryFile = (): Promise<string | null> => openTextFile(FILE);
