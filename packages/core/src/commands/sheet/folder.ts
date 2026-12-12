// Příkazy složek výkresů (návrh výkresových listů 3.4): nová složka (i z předvolby C, D.1.1, Atypy…), úprava
// předpony, oddělovače, počtu číslic, stupně a pořadí, smazání (výkresy zůstanou bez složky). Každý = krok Zpět.
import { folderPreset, nextOrder, SHEET_FOLDER_PRESETS } from '../../sheet/folders.ts';
import type { SheetFolder } from '../../sheet/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { folderOf, putFolder, reorder } from './common.ts';

const PRESETS = SHEET_FOLDER_PRESETS.map((p) => p.key);
const FIELDS = {
  name: { type: 'string', description: 'název složky (část dokumentace)' },
  prefix: { type: 'string', description: 'předpona čísla výkresu, např. D.1.1' },
  separator: { type: 'string', description: 'oddělovač předpony a pořadí (výchozí „.“)' },
  digits: S.number('počet číslic pořadí (výchozí 2)', { type: 'integer', minimum: 1, maximum: 4 }),
  stage: { type: 'string', description: 'stupeň dokumentace složky; prázdný = z projektu' },
} as const;

type FolderFields = Partial<Pick<SheetFolder, 'name' | 'prefix' | 'separator' | 'digits' | 'stage'>>;

export const sheetFolderCreate = defineCommand<FolderFields & { preset?: string }>({
  name: 'sheetFolder.create',
  label: 'Nová složka výkresů',
  description:
    'Vytvoří složku výkresů (část dokumentace) s předponou čísla. preset = předvolba ' +
    `(${SHEET_FOLDER_PRESETS.map((p) => `${p.key} = ${p.prefix} ${p.name}`).join(', ')}); ostatní pole ji přepíšou.`,
  group: 'Výkresy',
  params: S.object({ ...FIELDS, preset: S.enumOf(PRESETS, 'předvolba složky') }, []),
  examples: [{ preset: 'architektura' }, { name: 'Interiér – kuchyně', prefix: 'I.1' }],
  run(model, p, ctx) {
    const base = p.preset ? folderPreset(p.preset) : undefined;
    const name = (p.name ?? base?.name ?? 'Výkresy').trim();
    if (!name) fail('invalid', 'Název složky nesmí být prázdný');
    const folder: SheetFolder = {
      id: ctx.newId(),
      name,
      prefix: (p.prefix ?? base?.prefix ?? '').trim(),
      separator: p.separator ?? '.',
      digits: p.digits ?? 2,
      order: nextOrder(Object.values(model.sheetFolders)),
      ...(p.stage?.trim() ? { stage: p.stage.trim() } : {}),
    };
    return { model: putFolder(model, folder), created: [folder.id] };
  },
});

export const sheetFolderUpdate = defineCommand<FolderFields & { folderId: string; index?: number }>({
  name: 'sheetFolder.update',
  label: 'Upravit složku výkresů',
  description:
    'Změní název, předponu, oddělovač, počet číslic nebo stupeň složky; index = nové pořadí složky (0 = první). ' +
    'Čísla výkresů se přepočítají.',
  group: 'Výkresy',
  params: S.object(
    {
      folderId: S.id,
      ...FIELDS,
      index: S.number('nové pořadí (0 = první)', { type: 'integer', minimum: 0 }),
    },
    ['folderId'],
  ),
  run(model, p) {
    const f = folderOf(model, p.folderId);
    if (p.name !== undefined && !p.name.trim()) fail('invalid', 'Název složky nesmí být prázdný');
    const { stage: _s, ...rest } = f;
    const stage = p.stage === undefined ? f.stage : p.stage.trim();
    const next: SheetFolder = {
      ...rest,
      ...(p.name !== undefined ? { name: p.name.trim() } : {}),
      ...(p.prefix !== undefined ? { prefix: p.prefix.trim() } : {}),
      ...(p.separator !== undefined ? { separator: p.separator } : {}),
      ...(p.digits !== undefined ? { digits: p.digits } : {}),
      ...(stage ? { stage } : {}),
    };
    let m = putFolder(model, next);
    if (p.index === undefined) return { model: m };
    for (const [id, order] of reorder(Object.values(m.sheetFolders), f.id, p.index)) {
      const x = m.sheetFolders[id];
      if (x && x.order !== order) m = putFolder(m, { ...x, order });
    }
    return { model: m };
  },
});

export const sheetFolderDelete = defineCommand<{ folderId: string }>({
  name: 'sheetFolder.delete',
  label: 'Smazat složku výkresů',
  description: 'Smaže složku; její výkresy zůstanou (bez složky, čísla se přepočítají).',
  group: 'Výkresy',
  params: S.object({ folderId: S.id }, ['folderId']),
  run(model, p) {
    const f = folderOf(model, p.folderId);
    const { [f.id]: _gone, ...sheetFolders } = model.sheetFolders;
    const sheets = Object.fromEntries(
      Object.entries(model.sheets).map(([id, s]) => [id, s.folderId === f.id ? { ...s, folderId: null } : s]),
    );
    return { model: { ...model, sheetFolders, sheets } };
  },
});

export const SHEET_FOLDER_COMMANDS = [sheetFolderCreate, sheetFolderUpdate, sheetFolderDelete] as const;
