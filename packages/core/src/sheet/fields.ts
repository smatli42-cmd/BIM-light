// Pole razítka (návrh výkresových listů 3.6): hodnota se bere z informací o projektu, ze složky a z výkresu.
// Pole se ukládá klíčem (Rozhodl Code 6) – přejmenování pole razítko nerozbije. V3 z tohoto seznamu vznikne
// nabídka „Vložit pole“ editoru razítka.
import { infoFieldDef, PROJECT_NAME_KEY } from '../project-info/fields.ts';
import { customField, infoValue } from '../project-info/info.ts';
import type { Model } from '../model/types.ts';
import { foldersOf, sheetNumber, sheetOfCount } from './folders.ts';
import { formatLabel } from './formats.ts';
import { sourceInfo } from './source-info.ts';
import type { Sheet, SheetData, SheetDrawing } from './types.ts';

/**
 * Stavba v razítku: Název stavby, a když není vyplněný, název projektu (návrhy 12-30, A4). Vlastní razítka uložená
 * s polem Název projektu ukazují dál název projektu.
 */
export const BUILDING_TITLE = 'buildingTitle';

/** Pole výkresu (skupina Výkres) – nejsou v informacích o projektu. */
export const SHEET_FIELDS: readonly { key: string; label: string }[] = [
  { key: BUILDING_TITLE, label: 'Stavba' },
  { key: 'sheetName', label: 'Název výkresu' },
  { key: 'sheetNumber', label: 'Číslo výkresu' },
  { key: 'sheetScale', label: 'Měřítko' },
  { key: 'sheetFormat', label: 'Formát' },
  { key: 'sheetOf', label: 'Výkres X z Y' },
  { key: 'part', label: 'Část dokumentace' },
  { key: 'drawnBy', label: 'Vypracoval' },
  { key: 'checkedBy', label: 'Kontroloval' },
  { key: 'issueDate', label: 'Datum vydání' },
  { key: 'revision', label: 'Změna' },
  { key: 'status', label: 'Status' },
];

/** Údaje výkresu a jejich výchozí hodnota z informací o projektu (Rozhodl Code 7). */
const DATA_DEFAULT: Readonly<Record<keyof SheetData, string>> = {
  drawnBy: 'drawnBy',
  checkedBy: 'checkedBy',
  issueDate: 'date',
  revision: 'documentVersion',
  status: 'status',
};

/**
 * Měřítko do razítka: jedno = „1:50“, víc = „dle výkresu“, žádná kresba = prázdné (3.4). Výkaz a legenda
 * měřítko nemají (V3) a nepočítají se.
 */
export function sheetScale(m: Model, sheet: Sheet): string {
  // Výkaz ani perspektiva měřítko nemají.
  const infos = sheet.drawings.map((d) => sourceInfo(m, d.source));
  const scales = new Set(infos.flatMap((i) => (i && i.scaleText === undefined ? [i.scale] : [])));
  if (scales.size === 0) return '';
  return scales.size === 1 ? `1:${[...scales][0]}` : 'dle výkresu';
}

/**
 * Název výkresu: zadaný, jinak název první kresby (automatický název 3.4), jinak „Výkres“. Tabulka výkazu výkres
 * pojmenuje, jen když na něm žádná kresba není (zkušební stavby 4-10: půdorysy s tabulkami nejsou „Výkaz stěn“).
 */
export function sheetName(m: Model, sheet: Sheet): string {
  if (sheet.name) return sheet.name;
  const table = (d: SheetDrawing) => d.source.kind === 'schedule';
  const drawings = sheet.drawings;
  for (const d of [...drawings.filter((x) => !table(x)), ...drawings.filter(table)]) {
    const n = sourceInfo(m, d.source)?.name;
    if (n) return n;
  }
  return 'Výkres';
}

/** Údaj výkresu s výchozí hodnotou z projektu. */
export function sheetDataValue(m: Model, sheet: Sheet, key: keyof SheetData): string {
  return sheet.data[key] ?? infoValue(m, DATA_DEFAULT[key]);
}

/** Hodnota pole razítka podle klíče; neznámé pole = prázdné. */
export function sheetFieldValue(m: Model, sheet: Sheet, key: string): string {
  const folder = sheet.folderId ? foldersOf(m)[sheet.folderId] : undefined;
  switch (key) {
    case BUILDING_TITLE:
      return infoValue(m, 'buildingName').trim() || infoValue(m, PROJECT_NAME_KEY);
    case 'sheetName':
      return sheetName(m, sheet);
    case 'sheetNumber':
      return sheetNumber(m, sheet);
    case 'sheetScale':
      return sheetScale(m, sheet);
    case 'sheetFormat':
      return formatLabel(sheet.format);
    case 'sheetOf': {
      const { index, count } = sheetOfCount(m, sheet);
      return index > 0 ? `${index} z ${count}` : '';
    }
    case 'part':
      return folder?.name ?? '';
    case 'stage':
      return folder?.stage || infoValue(m, 'stage');
    case 'drawnBy':
    case 'checkedBy':
    case 'issueDate':
    case 'revision':
    case 'status':
      return sheetDataValue(m, sheet, key);
  }
  if (key === PROJECT_NAME_KEY || infoFieldDef(key) || customField(m, key)) return infoValue(m, key);
  return '';
}
