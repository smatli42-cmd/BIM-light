// Společné části příkazů výkresů (návrh výkresových listů 3.9): vyhledání, zápis do modelu, schémata.
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { CUSTOM_FORMAT, SHEET_FORMATS } from '../../sheet/formats.ts';
import type { Sheet, SheetFolder, SheetFormat } from '../../sheet/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { fail } from '../types.ts';

export const sheetOf = (m: Model, id: Id): Sheet =>
  m.sheets[id] ?? fail('not-found', `Výkres ${id} neexistuje`);
export const folderOf = (m: Model, id: Id): SheetFolder =>
  m.sheetFolders[id] ?? fail('not-found', `Složka výkresů ${id} neexistuje`);

export const putSheet = (m: Model, s: Sheet): Model => ({ ...m, sheets: { ...m.sheets, [s.id]: s } });
export const putFolder = (m: Model, f: SheetFolder): Model => ({
  ...m,
  sheetFolders: { ...m.sheetFolders, [f.id]: f },
});

/** Složka z parametru: id existující složky, nebo null (bez složky). */
export function folderParam(m: Model, folderId: Id | null | undefined): Id | null {
  if (folderId === undefined || folderId === null) return null;
  return folderOf(m, folderId).id;
}

const FORMAT_KEYS = [...SHEET_FORMATS.map((f) => f.key), CUSTOM_FORMAT];

export const FORMAT_SCHEMA: JsonSchema = S.object(
  {
    key: S.enumOf(FORMAT_KEYS, `formát: ${FORMAT_KEYS.join(', ')}`),
    landscape: { type: 'boolean', description: 'naležato' },
    width: S.number('šířka vlastního formátu (mm)', { minimum: 50, maximum: 5000 }),
    height: S.number('výška vlastního formátu (mm)', { minimum: 50, maximum: 5000 }),
  },
  ['key'],
);

/** Kontrola formátu: vlastní formát potřebuje šířku i výšku. */
export function checkFormat(f: SheetFormat & { landscape?: boolean }): SheetFormat {
  const out: SheetFormat = { key: f.key, landscape: f.landscape ?? true };
  if (f.key !== CUSTOM_FORMAT) return out;
  if (!f.width || !f.height) return fail('invalid', 'Vlastní formát potřebuje šířku i výšku');
  return { ...out, width: f.width, height: f.height };
}

/** Přeskládá pořadí: `id` na pozici `index` mezi `items` (ostatní se posunou), vrátí nová pořadí. */
export function reorder(items: readonly { id: Id; order: number }[], id: Id, index: number): Map<Id, number> {
  const rest = [...items].sort((a, b) => a.order - b.order).filter((i) => i.id !== id);
  const at = Math.max(0, Math.min(index, rest.length));
  const ids = [...rest.slice(0, at).map((i) => i.id), id, ...rest.slice(at).map((i) => i.id)];
  return new Map(ids.map((x, i) => [x, i]));
}
