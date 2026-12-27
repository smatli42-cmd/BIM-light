// Příkazy sloupce Pohledy Organizátoru (připomínka k V2): zařadit podlaží (uloží se jako pohled), řez / pohled
// nebo výkres místnosti (spárořez) mezi Pohledy a odebrat je odtud. Model ani kresba se nemění. Jeden příkaz
// pro všechny druhy i pro + Nový pohled z okna (copy = kopie téhož druhu; připomínka uživatele 2026-12-13:
// z Jižního pohledu se v Pohledech objevil půdorys střechy).
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { roomElevationDuplicate } from '../room-elevation/duplicate.ts';
import { sectionDuplicate } from '../section/duplicate.ts';
import { viewSave } from '../view/saved.ts';
import type { CommandContext } from '../types.ts';
import { view3dCreate } from '../view-3d/create.ts';
import { putView3d, view3dOf } from '../view-3d/view-3d.ts';
import { pieceViewRows, setInViews } from '../../piece-drawing/in-views.ts';
import { fileBeside } from '../../view-folder/edit.ts';
import type { ViewRef } from '../../view-folder/types.ts';
import { pieceDrawingOf } from '../piece-drawing/shared.ts';
import { saveStorey } from './place.ts';

type MarkKind = 'section' | 'roomElevation' | 'view3d' | 'pieceDrawing';
type Kind = 'storey' | 'view' | MarkKind;
const MARK_KINDS: readonly MarkKind[] = ['section', 'roomElevation', 'view3d', 'pieceDrawing'];
const KINDS: readonly Kind[] = ['storey', 'view', ...MARK_KINDS];
type Out = { model: Model; created?: Id[] };

/** Zařadí místo mezi Pohledy (`inViews`), nebo ho odebere. */
export function markInViews(m: Model, kind: MarkKind, id: Id, on: boolean): Model {
  if (kind === 'pieceDrawing')
    return setInViews(m, new Set(pieceViewRows(m, pieceDrawingOf(m, id)).map((r) => r.id)), on);
  if (kind === 'view3d') return putView3d(m, { ...view3dOf(m, id), inViews: on });
  if (kind === 'section') {
    const s = m.sections[id] ?? fail('not-found', `Řez ${id} neexistuje`);
    return { ...m, sections: { ...m.sections, [id]: { ...s, inViews: on } } };
  }
  const e = m.roomElevations[id] ?? fail('not-found', `Výkres místnosti ${id} neexistuje`);
  return { ...m, roomElevations: { ...m.roomElevations, [id]: { ...e, inViews: on } } };
}

/** Kopie téhož druhu (Revit Duplicate View); řez a výkres místnosti se rovnou zařadí mezi Pohledy. */
function copyInto(
  m: Model,
  kind: Exclude<Kind, 'storey' | 'pieceDrawing'>,
  id: Id,
  ctx: CommandContext,
): Out {
  if (kind === 'view') return viewSave.run(m, { viewId: id }, ctx) as Out;
  if (kind === 'view3d') {
    const r = view3dCreate.run(m, { fromViewId: id }, ctx) as Out;
    return beside(r, { kind, id });
  }
  const r = (
    kind === 'section'
      ? sectionDuplicate.run(m, { sectionId: id }, ctx)
      : roomElevationDuplicate.run(m, { roomElevationId: id }, ctx)
  ) as Out;
  return beside(r, { kind, id });
}

/** Kopie mezi Pohledy, ve složce hned pod původním. */
function beside(r: Out, source: ViewRef & { readonly kind: 'section' | 'roomElevation' | 'view3d' }): Out {
  const copy = r.created?.[0] ?? fail('invalid', 'Kopie nevznikla');
  const m = markInViews(r.model, source.kind, copy, true);
  return { model: fileBeside(m, source, { kind: source.kind, id: copy }), created: [copy] };
}

export const organizerAddView = defineCommand<{ source: { kind: Kind; id: Id }; copy?: boolean }>({
  name: 'organizer.addView',
  label: 'Zařadit mezi Pohledy',
  description:
    'Zařadí místo mezi Pohledy Organizátoru (odtud jde na výkres): storey = podlaží se uloží jako pohled ' +
    'z pracovního okna, view = pracovní okno se uloží (uložený pohled už v Pohledech je), section = řez / pohled, ' +
    'roomElevation = výkres místnosti (spárořez), view3d = 3D pohled, pieceDrawing = všechny pohledy výkresu kusu ' +
    'najednou (id z pieceDrawing.list; jeden pohled kusu = section nebo view3d). copy = kopie téhož druhu „<název> (2)“ zařazená mezi Pohledy ' +
    '(+ Nový pohled z okna); vrátí id kopie. Seznam: sheet.list › views.',
  group: 'Výkresy',
  params: S.object(
    {
      source: S.object(
        { kind: S.enumOf(KINDS, 'storey, view, section, roomElevation, view3d nebo pieceDrawing'), id: S.id },
        ['kind', 'id'],
      ),
      copy: { type: 'boolean', description: 'kopie téhož druhu místo zařazení' },
    },
    ['source'],
  ),
  examples: [
    { source: { kind: 'roomElevation', id: 'ROOM_ELEVATION_ID' } },
    { source: { kind: 'pieceDrawing', id: 'DRAWING_ID' } },
  ],
  run(model, p, ctx): Out {
    const { kind, id } = p.source;
    if (kind === 'storey') {
      const saved = saveStorey(model, id, ctx);
      return { model: saved.model, created: [saved.source.id] };
    }
    if (kind === 'pieceDrawing') {
      if (p.copy) fail('invalid', 'Kopie jde jen u jednoho pohledu, ne u celého výkresu kusu');
      return { model: markInViews(model, kind, id, true) };
    }
    if (p.copy) return copyInto(model, kind, id, ctx);
    if (kind === 'view') {
      if (model.views[id]?.saved) fail('invalid', `Pohled ${model.views[id]?.name} už je v Pohledech`);
      return viewSave.run(model, { viewId: id }, ctx) as Out;
    }
    return { model: markInViews(model, kind, id, true) };
  },
});

export const organizerRemoveView = defineCommand<{ source: { kind: MarkKind; id: Id } }>({
  name: 'organizer.removeView',
  label: 'Odebrat z Pohledů',
  description:
    'Odebere řez / pohled, výkres místnosti, 3D pohled nebo všechny pohledy výkresu kusu (pieceDrawing) ze sloupce Pohledy ' +
    'Organizátoru (v projektu i na výkresech zůstanou). Uložený pohled podlaží se maže příkazem view.delete.',
  group: 'Výkresy',
  params: S.object(
    {
      source: S.object(
        {
          kind: S.enumOf(MARK_KINDS, 'section, roomElevation, view3d nebo pieceDrawing'),
          id: S.id,
        },
        ['kind', 'id'],
      ),
    },
    ['source'],
  ),
  run: (model, p) => ({ model: markInViews(model, p.source.kind, p.source.id, false) }),
});

export const ORGANIZER_VIEW_COMMANDS = [organizerAddView, organizerRemoveView] as const;
