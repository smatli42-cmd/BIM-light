// Příkazy výkresů (návrh výkresových listů 3.4, 3.5, 3.9): nový výkres, úprava (název, číslo, vyřazení
// z číslování, formát, údaje výkresu), přesun mezi složkami / v pořadí a smazání (pohledy zůstanou).
import { DEFAULT_FORMAT } from '../../sheet/formats.ts';
import { nextOrder, sheetNumber, sheetsInFolder } from '../../sheet/folders.ts';
import { TITLE_BLOCK_CZ, titleBlockExists } from '../../sheet/title-block.ts';
import { SHEET_DATA_KEYS, type Sheet, type SheetData, type SheetFormat } from '../../sheet/types.ts';
import type { Model } from '../../model/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { checkFormat, folderParam, FORMAT_SCHEMA, putSheet, reorder, sheetOf } from './common.ts';

const FOLDER: JsonSchema = { oneOf: [S.id, { type: 'null' }], description: 'id složky; null = bez složky' };
const TEXT_OR_NULL: JsonSchema = { oneOf: [{ type: 'string' }, { type: 'null' }] };

/** Nový prázdný výkres na konci složky (bez zápisu do modelu). */
export function newSheet(
  m: Model,
  id: string,
  folderId: string | null,
  format?: SheetFormat,
  name?: string,
): Sheet {
  return {
    id,
    folderId,
    order: nextOrder(sheetsInFolder(m, folderId)),
    ...(name?.trim() ? { name: name.trim() } : {}),
    format: format ?? DEFAULT_FORMAT,
    titleBlockId: TITLE_BLOCK_CZ,
    data: {},
    drawings: [],
  };
}

export const sheetCreate = defineCommand<{ folderId?: string | null; name?: string; format?: SheetFormat }>({
  name: 'sheet.create',
  label: 'Nový výkres',
  description:
    'Vytvoří prázdný výkres (list s rámečkem a Razítkem CZ) na konci složky. Bez názvu dostane název první ' +
    'kresby; výchozí formát A3 naležato.',
  group: 'Výkresy',
  params: S.object({ folderId: FOLDER, name: { type: 'string' }, format: FORMAT_SCHEMA }, []),
  examples: [{ folderId: 'FOLDER_ID' }, { name: 'Půdorys 1.NP', format: { key: 'A4x3', landscape: true } }],
  run(model, p, ctx) {
    const format = p.format ? checkFormat(p.format) : undefined;
    const sheet = newSheet(model, ctx.newId(), folderParam(model, p.folderId), format, p.name);
    return { model: putSheet(model, sheet), created: [sheet.id] };
  },
});

type UpdateParams = {
  sheetId: string;
  name?: string;
  number?: string | null;
  unnumbered?: boolean;
  format?: SheetFormat;
  data?: Partial<Record<keyof SheetData, string | null>>;
  titleBlockId?: string;
};

/** Ruční číslo nesmí mít jiný výkres (ani jako automatické); velikost písmen se nerozlišuje. */
function checkNumberFree(model: Model, sheetId: string, number: string | undefined) {
  if (!number) return;
  const key = number.toLocaleUpperCase('cs');
  const other = Object.values(model.sheets).find(
    (o) => o.id !== sheetId && sheetNumber(model, o).toLocaleUpperCase('cs') === key,
  );
  if (other) fail('invalid', `Číslo ${sheetNumber(model, other)} už má jiný výkres – zvol jiné`);
}

/** Údaje výkresu: text přepíše, null nebo prázdný text vrátí výchozí hodnotu z projektu. */
function mergeData(data: SheetData, patch: UpdateParams['data']): SheetData {
  const merged = { ...data, ...patch } as Record<string, string | null | undefined>;
  return Object.fromEntries(
    Object.entries(merged).flatMap(([k, v]) => (typeof v === 'string' && v.trim() ? [[k, v.trim()]] : [])),
  );
}

export const sheetUpdate = defineCommand<UpdateParams>({
  name: 'sheet.update',
  label: 'Upravit výkres',
  description:
    'Změní název (prázdný = automatický podle první kresby), číslo (null = automatické), vyřazení z číslování ' +
    `(titulní list), formát, razítko titleBlockId a údaje výkresu data: ${SHEET_DATA_KEYS.join(', ')} (null = z informací o projektu).`,
  group: 'Výkresy',
  params: S.object(
    {
      sheetId: S.id,
      name: { type: 'string' },
      number: { ...TEXT_OR_NULL, description: 'ruční číslo; null = automatické' },
      unnumbered: { type: 'boolean', description: 'vyřadit z číslování' },
      format: FORMAT_SCHEMA,
      titleBlockId: {
        type: 'string',
        description: 'razítko: cz, cz-studie nebo id vlastního (titleBlock.list)',
      },
      data: {
        type: 'object',
        additionalProperties: false,
        properties: Object.fromEntries(SHEET_DATA_KEYS.map((k) => [k, TEXT_OR_NULL])),
      },
    },
    ['sheetId'],
  ),
  examples: [
    { sheetId: 'SHEET_ID', data: { drawnBy: 'Jan Vzor' } },
    { sheetId: 'SHEET_ID', number: 'D.1.1.00' },
  ],
  run(model, p) {
    const s = sheetOf(model, p.sheetId);
    const { name: _n, number: _no, unnumbered: _u, ...rest } = s;
    const name = p.name === undefined ? s.name : p.name.trim();
    const number = p.number === undefined ? s.number : p.number?.trim() || undefined;
    if (p.number !== undefined) checkNumberFree(model, s.id, number);
    const unnumbered = p.unnumbered ?? s.unnumbered;
    if (p.titleBlockId !== undefined && !titleBlockExists(model, p.titleBlockId))
      fail('not-found', `Razítko ${p.titleBlockId} neexistuje (titleBlock.list)`);
    const next: Sheet = {
      ...rest,
      ...(name ? { name } : {}),
      ...(number ? { number } : {}),
      ...(unnumbered ? { unnumbered } : {}),
      format: p.format ? checkFormat(p.format) : s.format,
      titleBlockId: p.titleBlockId ?? s.titleBlockId,
      data: mergeData(s.data, p.data),
    };
    return { model: putSheet(model, next) };
  },
});

export const sheetMove = defineCommand<{ sheetId: string; folderId?: string | null; index?: number }>({
  name: 'sheet.move',
  label: 'Přesunout výkres',
  description:
    'Přesune výkres do jiné složky (folderId, null = bez složky) a / nebo na pořadí index (0 = první). ' +
    'Automatická čísla se přepočítají.',
  group: 'Výkresy',
  params: S.object(
    { sheetId: S.id, folderId: FOLDER, index: S.number('pořadí ve složce', { type: 'integer', minimum: 0 }) },
    ['sheetId'],
  ),
  run(model, p) {
    const s = sheetOf(model, p.sheetId);
    const folderId = p.folderId === undefined ? s.folderId : folderParam(model, p.folderId);
    const siblings = sheetsInFolder(model, folderId).filter((x) => x.id !== s.id);
    let m = putSheet(model, { ...s, folderId, order: -1 });
    const orders = reorder([...siblings, { id: s.id, order: -1 }], s.id, p.index ?? siblings.length);
    for (const [id, order] of orders) {
      const x = m.sheets[id];
      if (x && x.order !== order) m = putSheet(m, { ...x, order });
    }
    return { model: m };
  },
});

export const sheetDelete = defineCommand<{ sheetId: string }>({
  name: 'sheet.delete',
  label: 'Smazat výkres',
  description: 'Smaže výkres i jeho texty, 2D kresbu a značky; pohledy na něm zůstanou v projektu.',
  group: 'Výkresy',
  params: S.object({ sheetId: S.id }, ['sheetId']),
  run(model, p) {
    const s = sheetOf(model, p.sheetId);
    const { [s.id]: _gone, ...sheets } = model.sheets;
    const drafts = Object.fromEntries(
      Object.entries(model.drafts).filter(([, d]) => !(d.owner.kind === 'sheet' && d.owner.sheetId === s.id)),
    );
    const symbols = Object.fromEntries(
      Object.entries(model.symbols).filter(
        ([, x]) => !(x.owner.kind === 'sheet' && x.owner.sheetId === s.id),
      ),
    );
    return { model: { ...model, sheets, drafts, symbols } };
  },
});

export const SHEET_EDIT_COMMANDS = [sheetCreate, sheetUpdate, sheetMove, sheetDelete] as const;
