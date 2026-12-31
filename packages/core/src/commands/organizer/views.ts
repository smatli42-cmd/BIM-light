// Hromadné úpravy vybraných řádků Obsahu (navrh-obsah OB4): zařadit do Pohledů, změnit měřítko, styl a zámek,
// odebrat z Pohledů a smazat. Každý příkaz je jeden krok Zpět a skládá se z příkazů pro jeden řádek.
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { moveToFolder } from '../../view-folder/edit.ts';
import { FOLDER_VIEW_KINDS, type ViewRef } from '../../view-folder/types.ts';
import { styleOf } from '../lookup.ts';
import { roomElevationDelete, roomElevationUpdate } from '../room-elevation/room-elevation.ts';
import { scheduleDelete } from '../schedule/schedule.ts';
import { S } from '../schema.ts';
import { sectionDelete, sectionUpdate } from '../section/section.ts';
import { saveStorey } from '../sheet/place.ts';
import { markInViews } from '../sheet/views.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import { viewSetStyle3d, viewSetScale3d } from './view-3d.ts';
import { viewDelete } from '../view/saved.ts';
import { viewSetMany } from '../view/view-folders.ts';
import { view3dDelete } from '../view-3d/view-3d.ts';
import { GROUP, refsSchema, unique, type RowRef } from './refs.ts';

const ADD_KINDS = ['storey', 'section', 'roomElevation', 'view3d'] as const;
type AddRef = RowRef<(typeof ADD_KINDS)[number]>;

export const organizerAddViews = defineCommand<{ sources: AddRef[]; viewFolderId?: Id }>({
  name: 'organizer.addViews',
  label: 'Zařadit vybrané do Pohledů',
  description:
    'Zařadí víc míst mezi Pohledy najednou (jako organizer.addView pro každé): podlaží se uloží jako pohled, řez, ' +
    'výkres místnosti a 3D se zařadí; co tam už je, zůstane. viewFolderId = složka pohledů, do které se vše přesune ' +
    '(viewFolder.list); bez ní jde každý ke svému druhu. Vrátí id uložených půdorysů. Jeden krok Zpět.',
  group: GROUP,
  params: S.object(
    { sources: refsSchema(ADD_KINDS, 'místa v pořadí, v jakém mají ve složce být'), viewFolderId: S.id },
    ['sources'],
  ),
  examples: [
    { sources: [{ kind: 'section', id: 'SECTION_ID' }, { kind: 'view3d', id: 'VIEW3D_ID' }] }, // prettier-ignore
    { sources: [{ kind: 'storey', id: 'STOREY_ID' }], viewFolderId: 'VIEW_FOLDER_ID' },
  ],
  run(model, p, ctx) {
    const folderId = p.viewFolderId;
    if (folderId && !model.viewFolders[folderId]) fail('not-found', `Složka pohledů ${folderId} neexistuje`);
    const { model: m, views, created } = intoViews(model, unique(p.sources), ctx);
    return { model: folderId ? moveToFolder(m, folderId, views) : m, created };
  },
});

/** Místa jako pohledy: podlaží se uloží, ostatní se zařadí. */
function intoViews(model: Model, sources: readonly AddRef[], ctx: CommandContext) {
  let m = model;
  const created: Id[] = [];
  const views = sources.map((r): ViewRef => {
    if (r.kind !== 'storey') {
      m = markInViews(m, r.kind, r.id, true);
      return { kind: r.kind, id: r.id };
    }
    const saved = saveStorey(m, r.id, ctx);
    m = saved.model;
    created.push(saved.source.id);
    return { kind: 'view', id: saved.source.id };
  });
  return { model: m, views, created };
}

interface Patch {
  readonly scale?: number;
  readonly styleId?: Id;
  readonly reset?: boolean;
  readonly locked?: boolean;
}

/** Úprava jednoho pohledu příkazem jeho druhu; co druh neumí (zámek řezu, měřítko perspektivy), se vynechá. */
function updated(m: Model, r: ViewRef, p: Patch, ctx: CommandContext): Model {
  const look = {
    ...(p.scale !== undefined && { scale: p.scale }),
    ...(p.styleId !== undefined && { styleId: p.styleId }),
  };
  if (r.kind === 'view') return viewSetMany.run(m, { ...p, viewIds: [r.id] }, ctx).model;
  if (!Object.keys(look).length) return m;
  if (r.kind === 'section') return sectionUpdate.run(m, { ...look, sectionId: r.id }, ctx).model;
  if (r.kind === 'roomElevation')
    return roomElevationUpdate.run(m, { ...look, roomElevationId: r.id }, ctx).model;
  const styled = p.styleId === undefined ? m : viewSetStyle3d(m, r.id, p.styleId, ctx);
  return p.scale === undefined ? styled : viewSetScale3d(styled, r.id, p.scale, ctx);
}

export const organizerUpdateViews = defineCommand<{ views: ViewRef[] } & Patch>({
  name: 'organizer.updateViews',
  label: 'Upravit vybrané pohledy',
  description:
    'Hromadně změní pohledům kteréhokoli druhu měřítko (scale; perspektiva ho nemá a zůstane) nebo styl (styleId; ' +
    'místní úpravy zůstanou u původního stylu a vrátí se s ním). reset = vrátit úpravy ke stylu a locked = zámek podle stylu platí jen pro uložené ' +
    'půdorysy a situace, ostatní druhy se vynechají (zamknout jde jen pohled bez úprav, jinak i reset: true). Jeden krok Zpět.',
  group: GROUP,
  params: S.object(
    {
      views: refsSchema(FOLDER_VIEW_KINDS, 'pohledy (druh a id ze sheet.list › views)'),
      scale: S.number('jmenovatel měřítka', { exclusiveMinimum: 0 }),
      styleId: S.id,
      reset: { type: 'boolean', description: 'vrátit všechny úpravy ke stylu' },
      locked: { type: 'boolean', description: 'zamknout podle stylu, nebo odemknout' },
    },
    ['views'],
  ),
  examples: [{ views: [{ kind: 'view', id: 'VIEW_ID' }, { kind: 'section', id: 'SECTION_ID' }], scale: 50 }], // prettier-ignore
  run(model, { views, ...patch }, ctx) {
    if (!Object.keys(patch).length) fail('invalid', 'Zadej scale, styleId, reset nebo locked');
    if (patch.styleId) styleOf(model, patch.styleId);
    const m = unique(views).reduce((out, r) => updated(out, r, patch, ctx), model);
    if (m === model) fail('invalid', 'Vybraným pohledům tuhle vlastnost změnit nejde');
    return { model: m };
  },
});

export const organizerRemoveViews = defineCommand<{ views: ViewRef[] }>({
  name: 'organizer.removeViews',
  label: 'Odebrat vybrané z Pohledů',
  description:
    'Odebere víc pohledů z Pohledů najednou: řez, výkres místnosti a 3D v projektu i na výkresech zůstane, uložený ' +
    'půdorys a situace se smaže (jinde není; na výkresu po něm zůstane „chybí pohled“ – nejdřív se zeptej uživatele). ' +
    'Jeden krok Zpět.',
  group: GROUP,
  params: S.object({ views: refsSchema(FOLDER_VIEW_KINDS, 'pohledy (sheet.list › views)') }, ['views']),
  examples: [{ views: [{ kind: 'section', id: 'SECTION_ID' }, { kind: 'view3d', id: 'VIEW3D_ID' }] }], // prettier-ignore
  run: (model, p, ctx) => ({
    model: unique(p.views).reduce(
      (m, r) =>
        r.kind === 'view'
          ? viewDelete.run(m, { viewId: r.id }, ctx).model
          : markInViews(m, r.kind, r.id, false),
      model,
    ),
  }),
});

const DELETE_KINDS = [...FOLDER_VIEW_KINDS, 'schedule'] as const;
type DeleteRef = RowRef<(typeof DELETE_KINDS)[number]>;

const DELETE: Readonly<Record<DeleteRef['kind'], (m: Model, id: Id, ctx: CommandContext) => Model>> = {
  view: (m, viewId, ctx) => viewDelete.run(m, { viewId }, ctx).model,
  section: (m, sectionId, ctx) => sectionDelete.run(m, { sectionId }, ctx).model,
  roomElevation: (m, roomElevationId, ctx) => roomElevationDelete.run(m, { roomElevationId }, ctx).model,
  view3d: (m, viewId, ctx) => view3dDelete.run(m, { viewId }, ctx).model,
  schedule: (m, scheduleId, ctx) => scheduleDelete.run(m, { scheduleId }, ctx).model,
};

export const organizerDeleteViews = defineCommand<{ sources: DeleteRef[] }>({
  name: 'organizer.deleteViews',
  label: 'Smazat vybrané pohledy a výkazy',
  description:
    'Smaže z projektu víc řezů, pohledů, výkresů místností, 3D pohledů, uložených pohledů a výkazů najednou (prvky ' +
    'modelu zůstanou; poslední 3D pohled smazat nejde). Podlaží se maže příkazem storey.delete. Jeden krok Zpět.',
  group: GROUP,
  params: S.object({ sources: refsSchema(DELETE_KINDS, 'co smazat') }, ['sources']),
  examples: [{ sources: [{ kind: 'section', id: 'SECTION_ID' }, { kind: 'schedule', id: 'SCHEDULE_ID' }] }], // prettier-ignore
  run: (model, p, ctx) => ({
    model: unique(p.sources).reduce(
      // Legendu pohledu smazal už její pohled.
      (m, r) =>
        r.kind === 'schedule' && model.schedules[r.id] && !m.schedules[r.id]
          ? m
          : DELETE[r.kind](m, r.id, ctx),
      model,
    ),
  }),
});
