// Soubor se šablonou předmětu v prohlížeči (navrh-p2b-sablony PS8, základ 13): uložení a výběr .json přes
// souborové API (Chrome, Edge), jinde stažení a výběr souboru. Obsah čte a kontroluje jádro (itemTemplate.import).
import { TEMPLATE_FILE_EXTENSION } from '@bim-light/core';
import { openTextFile, saveTextFile, type TextFileKind } from './text-file.ts';

const FILE: TextFileKind = {
  description: 'Šablona předmětu BIM-light',
  extension: TEMPLATE_FILE_EXTENSION,
  testid: 'template-file-input',
};

/** Uloží text šablony; vrátí jméno souboru, nebo null při zrušení. */
export const saveTemplateFile = (suggestedName: string, text: string): Promise<string | null> =>
  saveTextFile(FILE, suggestedName, text);

/** Vybere soubor se šablonou a vrátí jeho text, nebo null při zrušení. */
export const openTemplateFile = (): Promise<string | null> => openTextFile(FILE);
