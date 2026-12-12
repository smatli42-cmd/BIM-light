// Kresby na výkrese (návrh výkresových listů 3.3, 3.5, 3.9): umístit pohled (i rovnou místo = podlaží, které
// se nejdřív uloží jako pohled, a i „do nového výkresu“) jedním krokem Zpět; posun, odebrání a titulek kresby.
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { putView } from '../../model/update.ts';
import { boxCenter, freeSpot, sourceSize } from '../../sheet/layout.ts';
import { sourceBox, sourceExists } from '../../sheet/source.ts';
import { SHEET_SOURCE_KINDS, type Sheet, type SheetDrawing, type SheetSource } from '../../sheet/types.ts';
import type { View } from '../../view/types.ts';
import { freeViewName, workingViewOf } from '../../view/working.ts';
import { storeyOf } from '../lookup.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import { folderParam, putSheet, sheetOf } from './common.ts';
import { newSheet } from './sheet.ts';

type PlaceKind = SheetSource['kind'] | 'storey';
const SOURCE: JsonSchema = S.object(
  {
    kind: S.enumOf(
      [...SHEET_SOURCE_KINDS, 'storey'],
      'view = uložený pohled, section = řez / pohled, roomElevation = výkres místnosti, storey = podlaží ' +
        '(uloží se jako pohled z pracovního okna)',
    ),
    id: S.id,
  },
  ['kind', 'id'],
);

/** Podlaží → nový uložený pohled z nastavení pracovního okna (Organizátor: místo rovnou na výkres). */
export function saveStorey(
  m: Model,
  storeyId: Id,
  ctx: CommandContext,
): { model: Model; source: SheetSource } {
  const storey = storeyOf(m, storeyId);
  const work = workingViewOf(m, storeyId) ?? fail('not-found', `Podlaží ${storey.name} nemá pracovní okno`);
  const { temporary: _t, ...rest } = work;
  const view: View = {
    ...rest,
    id: ctx.newId(),
    name: freeViewName(m, `Půdorys ${storey.name}`),
    saved: true,
  };
  return { model: putView(m, view), source: { kind: 'view', id: view.id } };
}

/** Výkres pro umístění: daný, nebo nový ve složce. */
function targetSheet(m: Model, p: { sheetId?: Id; folderId?: Id | null }, ctx: CommandContext): Sheet {
  if (p.sheetId) return sheetOf(m, p.sheetId);
  return newSheet(m, ctx.newId(), folderParam(m, p.folderId));
}

export const sheetPlace = defineCommand<{
  sheetId?: Id;
  folderId?: Id | null;
  source: { kind: PlaceKind; id: Id };
  at?: Vec2;
}>({
  name: 'sheet.place',
  label: 'Umístit na výkres',
  description:
    'Umístí pohled na výkres jako živou kresbu (měřítko a výřez patří pohledu). Bez sheetId vytvoří nový ' +
    'výkres ve složce folderId. source.kind storey = podlaží: nejdřív se uloží jako pohled. at = střed kresby ' +
    'na papíře (mm od levého dolního rohu); bez něj volné místo nad razítkem. Jeden krok Zpět.',
  group: 'Výkresy',
  params: S.object({ sheetId: S.id, folderId: S.id, source: SOURCE, at: S.point }, ['source']),
  examples: [
    { sheetId: 'SHEET_ID', source: { kind: 'view', id: 'VIEW_ID' } },
    { folderId: 'FOLDER_ID', source: { kind: 'storey', id: 'STOREY_ID' } },
    { sheetId: 'SHEET_ID', source: { kind: 'section', id: 'SECTION_ID' }, at: { x: 300, y: 150 } },
  ],
  run(model, p, ctx) {
    let m = model;
    const created: Id[] = [];
    const sheet = targetSheet(m, p, ctx);
    if (!p.sheetId) created.push(sheet.id);
    let source: SheetSource;
    if (p.source.kind === 'storey') {
      const saved = saveStorey(m, p.source.id, ctx);
      m = saved.model;
      source = saved.source;
      created.push(source.id);
    } else source = { kind: p.source.kind, id: p.source.id };
    if (!sourceExists(m, source))
      fail('not-found', `Pohled ${source.id} (${source.kind}) neexistuje nebo není uložený`);
    if (sheet.drawings.some((d) => d.source.kind === source.kind && d.source.id === source.id))
      fail('invalid', 'Pohled už na tomto výkrese je');
    const drawing: SheetDrawing = {
      id: ctx.newId(),
      source,
      anchor: boxCenter(sourceBox(m, source)),
      at: p.at ?? freeSpot(m, sheet, sourceSize(m, source)),
    };
    created.push(drawing.id);
    return { model: putSheet(m, { ...sheet, drawings: [...sheet.drawings, drawing] }), created };
  },
});

export const drawingOf = (s: Sheet, id: Id): SheetDrawing =>
  s.drawings.find((d) => d.id === id) ?? fail('not-found', `Kresba ${id} na výkrese není`);

export const withDrawing = (s: Sheet, d: SheetDrawing): Sheet => ({
  ...s,
  drawings: s.drawings.map((x) => (x.id === d.id ? d : x)),
});

export const sheetMoveDrawing = defineCommand<{ sheetId: Id; drawingId: Id; at: Vec2 }>({
  name: 'sheet.moveDrawing',
  label: 'Posunout kresbu',
  description:
    'Posune kresbu na výkrese: at = nová poloha jejího středu na papíře (mm od levého dolního rohu).',
  group: 'Výkresy',
  params: S.object({ sheetId: S.id, drawingId: S.id, at: S.point }, ['sheetId', 'drawingId', 'at']),
  run(model, p) {
    const s = sheetOf(model, p.sheetId);
    return { model: putSheet(model, withDrawing(s, { ...drawingOf(s, p.drawingId), at: p.at })) };
  },
});

export const sheetRemoveDrawing = defineCommand<{ sheetId: Id; drawingId: Id }>({
  name: 'sheet.removeDrawing',
  label: 'Odebrat kresbu',
  description: 'Odebere kresbu z výkresu; pohled zůstane v projektu.',
  group: 'Výkresy',
  params: S.object({ sheetId: S.id, drawingId: S.id }, ['sheetId', 'drawingId']),
  run(model, p) {
    const s = sheetOf(model, p.sheetId);
    drawingOf(s, p.drawingId);
    return { model: putSheet(model, { ...s, drawings: s.drawings.filter((d) => d.id !== p.drawingId) }) };
  },
});

export const sheetSetDrawingTitle = defineCommand<{
  sheetId: Id;
  drawingId: Id;
  title?: string | null;
  showTitle?: boolean;
}>({
  name: 'sheet.setDrawingTitle',
  label: 'Titulek kresby',
  description:
    'Titulek pod kresbou: title = přepis jen pro tento výkres (null nebo prázdný = název pohledu), ' +
    'showTitle = zobrazit titulek.',
  group: 'Výkresy',
  params: S.object(
    {
      sheetId: S.id,
      drawingId: S.id,
      title: { oneOf: [{ type: 'string' }, { type: 'null' }] },
      showTitle: { type: 'boolean' },
    },
    ['sheetId', 'drawingId'],
  ),
  run(model, p) {
    const s = sheetOf(model, p.sheetId);
    const { title: old, showTitle: oldShow, ...rest } = drawingOf(s, p.drawingId);
    const title = p.title === undefined ? old : p.title?.trim() || undefined;
    const show = p.showTitle ?? oldShow ?? true;
    const d: SheetDrawing = { ...rest, ...(title ? { title } : {}), ...(show ? {} : { showTitle: false }) };
    return { model: putSheet(model, withDrawing(s, d)) };
  },
});

export const SHEET_DRAWING_COMMANDS = [
  sheetPlace,
  sheetMoveDrawing,
  sheetRemoveDrawing,
  sheetSetDrawingTitle,
] as const;
