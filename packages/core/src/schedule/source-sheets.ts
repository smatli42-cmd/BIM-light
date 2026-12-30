// Seznam výkresů jako výkaz (návrh výkresových listů 3.4, V3 bod 10; základ 8): řádek = výkres s číslem,
// názvem, formátem, měřítkem a složkou. Pořadí jako v Organizátoru (složky, pak výkresy bez složky).
// Na titulní list se umístí jako každý výkaz (kresba druhu schedule). Filtr podlaží, stavů a variant se
// na výkresy nevztahuje (výkres je za celý projekt) – zdroj ho nečte.
import type { Model } from '../model/types.ts';
import { sheetDataValue, sheetName, sheetScale } from '../sheet/fields.ts';
import { orderedFolders, sheetNumber, sheetsInFolder } from '../sheet/folders.ts';
import { formatLabel } from '../sheet/formats.ts';
import { czDate } from '../sheet/title-block-cells.ts';
import type { Sheet } from '../sheet/types.ts';
import { num, text, type ScheduleSourceDef } from './fields.ts';
import type { ScheduleRow } from './types.ts';

/** Výkresy v pořadí Organizátoru. */
function ordered(m: Model): { sheet: Sheet; folder: string }[] {
  const out = orderedFolders(m).flatMap((f) =>
    sheetsInFolder(m, f.id).map((sheet) => ({ sheet, folder: f.name })),
  );
  return [...out, ...sheetsInFolder(m, null).map((sheet) => ({ sheet, folder: '' }))];
}

function row(m: Model, sheet: Sheet, folder: string, order: number): ScheduleRow {
  return {
    order,
    number: sheetNumber(m, sheet),
    name: sheetName(m, sheet),
    format: formatLabel(sheet.format),
    scale: sheetScale(m, sheet),
    folder,
    // Stejně jako razítko: prázdný údaj výkresu bere údaj projektu (návrhy 12-30, A3).
    issueDate: czDate(sheetDataValue(m, sheet, 'issueDate')),
    revision: sheetDataValue(m, sheet, 'revision'),
    count: 1,
  };
}

export const SHEETS_SOURCE: ScheduleSourceDef = {
  label: 'Výkresy (seznam výkresů)',
  fields: [
    num('order', 'Pořadí', '', 0, false),
    text('number', 'Číslo'),
    text('name', 'Název výkresu'),
    text('format', 'Formát'),
    text('scale', 'Měřítko'),
    text('folder', 'Část'),
    text('issueDate', 'Datum'),
    text('revision', 'Změna'),
    num('count', 'Počet', 'ks', 0),
  ],
  defaultFields: ['number', 'name', 'format', 'scale'],
  defaultSortBy: 'order',
  rows: (m) => ordered(m).map((x, i) => row(m, x.sheet, x.folder, i + 1)),
};
