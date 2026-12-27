// Příkazy složek Pohledů (navrh-obsah OB3): založit i prázdnou, přejmenovat, přesunout, zrušit a dát do ní pohledy
// všech druhů na zvolené místo. Každý = krok Zpět; model ani kresba se nemění.
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { omitIds } from '../../model/update.ts';
import { addViewFolder, freeViewFolderName, putViewFolder, viewFolderNamed } from '../../view-folder/edit.ts';
import { FOLDER_VIEW_KINDS, type ViewFolder, type ViewRef } from '../../view-folder/types.ts';
import { reorder } from '../sheet/common.ts';
import { placeInFolder } from './place.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

const GROUP = 'Zobrazení';
const INDEX = (what: string) => S.number(`místo ${what} (0 = první)`, { type: 'integer', minimum: 0 });
const FOLDER: JsonSchema = {
  oneOf: [S.id, { type: 'null' }],
  description: 'id složky pohledů; null = bez složky',
};
const VIEWS: JsonSchema = {
  type: 'array',
  minItems: 1,
  description: 'pohledy v pořadí, v jakém mají ve složce být (druh a id ze sheet.list › views)',
  items: S.object(
    {
      kind: S.enumOf(FOLDER_VIEW_KINDS, 'view = uložený půdorys nebo situace, section = řez / pohled…'),
      id: S.id,
    },
    ['kind', 'id'],
  ),
};

const folderOf = (m: Model, id: Id): ViewFolder =>
  m.viewFolders[id] ?? fail('not-found', `Složka pohledů ${id} neexistuje`);

function folderName(m: Model, name: string, own?: Id): string {
  const clean = name.trim();
  if (!clean) fail('invalid', 'Název složky nesmí být prázdný');
  const other = viewFolderNamed(m, clean);
  if (other && other.id !== own) fail('invalid', `Složka ${clean} už v Pohledech je`);
  return clean;
}

function moveFolder(m: Model, id: Id, index: number): Model {
  let out = m;
  for (const [key, order] of reorder(Object.values(m.viewFolders), id, index)) {
    const f = out.viewFolders[key];
    if (f && f.order !== order) out = putViewFolder(out, { ...f, order });
  }
  return out;
}

export const viewFolderCreate = defineCommand<{ name?: string; index?: number; views?: ViewRef[] }>({
  name: 'viewFolder.create',
  label: 'Nová složka pohledů',
  description:
    'Založí složku v Obsah › Pohledy, i prázdnou (bez názvu „Nová složka“). views = pohledy, které se do ní ' +
    'rovnou přesunou; index = místo mezi složkami, jinak na konci. Vrátí id složky.',
  group: GROUP,
  params: S.object({ name: { type: 'string' }, index: INDEX('mezi složkami'), views: VIEWS }, []),
  examples: [
    { name: 'Pro stavební úřad' },
    { name: 'Interiér', views: [{ kind: 'section', id: 'SECTION_ID' }] },
  ],
  run(model, p, ctx) {
    const id = ctx.newId();
    const name = p.name === undefined ? freeViewFolderName(model) : folderName(model, p.name);
    let m = addViewFolder(model, id, name);
    if (p.index !== undefined) m = moveFolder(m, id, p.index);
    return { model: p.views ? placeInFolder(m, id, p.views) : m, created: [id] };
  },
});

export const viewFolderUpdate = defineCommand<{ viewFolderId: Id; name?: string; index?: number }>({
  name: 'viewFolder.update',
  label: 'Upravit složku pohledů',
  description: 'Přejmenuje složku pohledů (název musí být volný) nebo ji posune mezi složkami (index).',
  group: GROUP,
  params: S.object({ viewFolderId: S.id, name: { type: 'string' }, index: INDEX('mezi složkami') }, [
    'viewFolderId',
  ]),
  run(model, p) {
    const f = folderOf(model, p.viewFolderId);
    const m =
      p.name === undefined ? model : putViewFolder(model, { ...f, name: folderName(model, p.name, f.id) });
    return { model: p.index === undefined ? m : moveFolder(m, f.id, p.index) };
  },
});

export const viewFolderDelete = defineCommand<{ viewFolderId: Id }>({
  name: 'viewFolder.delete',
  label: 'Zrušit složku pohledů',
  description: 'Zruší složku pohledů. Pohledy zůstanou v Pohledech bez složky.',
  group: GROUP,
  params: S.object({ viewFolderId: S.id }, ['viewFolderId']),
  run: (model, p) => ({
    model: { ...model, viewFolders: omitIds(model.viewFolders, [folderOf(model, p.viewFolderId).id]) },
  }),
});

export const viewFolderPlace = defineCommand<{
  viewFolderId: Id | null;
  views: ViewRef[];
  index?: number;
}>({
  name: 'viewFolder.place',
  label: 'Přesunout do složky',
  description:
    'Přesune pohledy kteréhokoli druhu do složky pohledů (null = bez složky) na místo index mezi ostatními ' +
    'pohledy složky, jinak na konec; stejným příkazem se mění pořadí uvnitř složky. Řez, výkres místnosti a 3D, ' +
    'který v Pohledech ještě není, se zařadí. Složky a pohledy vrátí viewFolder.list.',
  group: GROUP,
  params: S.object({ viewFolderId: FOLDER, views: VIEWS, index: INDEX('ve složce') }, [
    'viewFolderId',
    'views',
  ]),
  examples: [
    { viewFolderId: 'VIEW_FOLDER_ID', views: [{ kind: 'view', id: 'VIEW_ID' }], index: 0 },
    { viewFolderId: null, views: [{ kind: 'view3d', id: 'VIEW3D_ID' }] },
  ],
  run(model, p) {
    const id = p.viewFolderId && folderOf(model, p.viewFolderId).id;
    return { model: placeInFolder(model, id, p.views, p.index) };
  },
});

export const VIEW_FOLDERS_COMMANDS = [
  viewFolderCreate,
  viewFolderUpdate,
  viewFolderDelete,
  viewFolderPlace,
] as const;
