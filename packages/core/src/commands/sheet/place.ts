// Kresby na výkrese (návrh výkresových listů 3.3, 3.5, 3.9): umístit pohled (i rovnou místo = podlaží, které
// se nejdřív uloží jako pohled, a i „do nového výkresu“) jedním krokem Zpět; posun a odebrání kresby (titulek title.ts).
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { putView } from '../../model/update.ts';
import { setInViews } from '../../piece-drawing/in-views.ts';
import { ownTitleWidth } from '../../sheet/title.ts';
import { freeSpot } from '../../sheet/free-spot.ts';
import { boxCenter, drawingRect, sourceSize } from '../../sheet/layout.ts';
import { SOURCE_KIND_LABEL, sourceBox, sourceExists } from '../../sheet/source.ts';
import { SHEET_TURNS, type SheetTurn } from '../../sheet/turn.ts';
import type { Rect } from '../../sheet/formats.ts';
import {
  SHEET_SOURCE_KINDS,
  type Sheet,
  type SheetDrawing,
  type SheetSource,
  type TitlePos,
} from '../../sheet/types.ts';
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
      'view = uložený pohled, section = řez / pohled, roomElevation = výkres místnosti, schedule = výkaz ' +
        'nebo legenda (tabulka, id z schedule.list; seznam výkresů = zdroj sheets), view3d = uložený 3D pohled (čárová ' +
        'kresba; kamera view3d.setCamera, velikost view3d.setScale), storey = podlaží ' +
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
    'Umístí pohled na výkres jako živou kresbu (měřítko a výřez patří pohledu): půdorys, řez, výkres místnosti, ' +
    'výkaz i 3D pohled (perspektivu, view3d). Bez sheetId vytvoří nový výkres ve složce folderId. source.kind ' +
    'storey = podlaží: nejdřív se uloží jako pohled; pohled výkresu kusu se zařadí i mezi Pohledy (ostatní řezy ne). at = střed kresby na papíře (mm od levého dolního rohu); bez něj volné místo nad razítkem. Jeden krok Zpět.',
  group: 'Výkresy',
  params: S.object({ sheetId: S.id, folderId: S.id, source: SOURCE, at: S.point }, ['source']),
  examples: [
    { sheetId: 'SHEET_ID', source: { kind: 'view', id: 'VIEW_ID' } },
    { folderId: 'FOLDER_ID', source: { kind: 'storey', id: 'STOREY_ID' } },
    { sheetId: 'SHEET_ID', source: { kind: 'section', id: 'SECTION_ID' }, at: { x: 300, y: 150 } },
    { sheetId: 'SHEET_ID', source: { kind: 'view3d', id: 'VIEW3D_ID' } },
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
      fail(
        'not-found',
        `${SOURCE_KIND_LABEL[source.kind]} ${source.id} neexistuje (pohled musí být uložený)`,
      );
    if (sheet.drawings.some((d) => d.source.kind === source.kind && d.source.id === source.id))
      fail('invalid', `${SOURCE_KIND_LABEL[source.kind]} už na tomto výkrese je`);
    const placed: SheetDrawing = {
      id: ctx.newId(),
      source,
      // 3D pohled má počátek kresby v cíli kamery – ten zůstane na místě i po natočení.
      anchor: source.kind === 'view3d' ? { x: 0, y: 0 } : boxCenter(sourceBox(m, source)),
      at: p.at ?? { x: 0, y: 0 },
    };
    const at = p.at ?? freeSpot(m, sheet, sourceSize(m, source), ownTitleWidth(m, sheet, placed));
    const drawing = { ...placed, at };
    created.push(drawing.id);
    // Pohled kusu na listu je vždy i v Pohledech (připomínka uživatele 2026-12-27); obyčejný řez se nezařazuje.
    const piece = (source.kind === 'section' ? m.sections : m.views3d)[source.id]?.piece;
    if (piece) m = setInViews(m, new Set([source.id]), true);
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

/** Ručně umístěný titulek po otočení kresby: mimo rámeček drží odstup, uvnitř a na střed poměrnou polohu. */
function turnedTitle(p: TitlePos, was: Rect, now: Rect): TitlePos {
  const along = (v: number, a: number, b: number) => (v <= 0 ? v : v >= a ? v + b - a : (v * b) / a);
  return { ...p, x: along(p.x, was.w, now.w), y: along(p.y, was.h, now.h) };
}

export const sheetRotateDrawing = defineCommand<{ sheetId: Id; drawingId: Id; rotation: SheetTurn }>({
  name: 'sheet.rotateDrawing',
  label: 'Otočit kresbu na listu',
  description:
    'Otočí kresbu pohledu na výkrese: rotation = 0, 90, 180 nebo 270 stupňů proti směru hodin (celkové natočení, ne ' +
    'přírůstek). Rámeček zůstane středem na místě, texty a kóty jsou dál čitelné zdola nebo zprava. Pohled sám ani ' +
    'jeho kresba na jiném listu se nezmění. Výkaz a legenda otočit nejdou.',
  group: 'Výkresy',
  params: S.object(
    {
      sheetId: S.id,
      drawingId: S.id,
      rotation: { type: 'integer', enum: [...SHEET_TURNS], description: 'stupně proti směru hodin' },
    },
    ['sheetId', 'drawingId', 'rotation'],
  ),
  examples: [{ sheetId: 'SHEET_ID', drawingId: 'DRAWING_ID', rotation: 90 }],
  run(model, p) {
    const s = sheetOf(model, p.sheetId);
    const { rotation: _was, ...d } = drawingOf(s, p.drawingId);
    if (d.source.kind === 'schedule') fail('invalid', 'Výkaz ani legenda na listu otočit nejde');
    const next: SheetDrawing = { ...d, ...(p.rotation && { rotation: p.rotation }) };
    const [a, b] = [drawingRect(model, drawingOf(s, d.id)), drawingRect(model, next)];
    const at = {
      x: d.at.x + a.x + a.w / 2 - b.x - b.w / 2,
      y: d.at.y + a.y + a.h / 2 - b.y - b.h / 2,
    };
    const titlePos = next.titlePos && turnedTitle(next.titlePos, a, b);
    return { model: putSheet(model, withDrawing(s, { ...next, at, ...(titlePos && { titlePos }) })) };
  },
});

export const SHEET_DRAWING_COMMANDS = [
  sheetPlace,
  sheetMoveDrawing,
  sheetRotateDrawing,
  sheetRemoveDrawing,
] as const;
